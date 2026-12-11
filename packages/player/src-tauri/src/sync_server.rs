use std::collections::{HashMap, HashSet};
use std::convert::Infallible;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU16, Ordering};
use std::sync::Arc;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use axum::body::Body;
use axum::extract::State;
use axum::http::{header, HeaderMap, Method, Response, StatusCode};
use axum::routing::{get, post};
use chrono::Utc;
use futures::stream;
use serde_json::{json, Map, Number, Value};
use tauri::{AppHandle, Manager};
use tokio::sync::{broadcast, Mutex};
use tokio_util::sync::CancellationToken;

use crate::net::local_lan_ip;

const DEFAULT_SYNC_PORT: u16 = 4122;
const MAX_BODY_BYTES: usize = 50 * 1024 * 1024;
const DEFAULT_DURATION_MS: f64 = 180_000.0;
const LEGACY_COMPLETION: f64 = 0.7;
const FILE_WATCH_INTERVAL_MS: u64 = 750;
const SSE_KEEPALIVE_SECS: u64 = 25;

const COUNTERS: [&str; 4] = [
    "playCount",
    "skipCount",
    "immediateSkipCount",
    "totalListenMs",
];

const DEVICE_SPECIFIC_SETTINGS_KEYS: [&str; 14] = [
    "core.playback.volume",
    "playback.volume",
    "volume",
    "core.playback.muted",
    "playback.muted",
    "muted",
    "core.playback.shuffle",
    "playback.shuffle",
    "shuffle",
    "core.playback.repeat",
    "playback.repeat",
    "repeat",
    "core.carMode.autoBluetooth",
    "core.carMode.keepScreenAwake",
];

static ACTIVE_SYNC_PORT: AtomicU16 = AtomicU16::new(DEFAULT_SYNC_PORT);

struct SyncServerHandle {
    cancel: CancellationToken,
}

#[derive(Clone)]
struct SyncState {
    app_data: Arc<PathBuf>,
    tx: broadcast::Sender<String>,
    write_lock: Arc<Mutex<()>>,
    cancel: CancellationToken,
}

fn is_device_specific_setting(key: &str) -> bool {
    DEVICE_SPECIFIC_SETTINGS_KEYS.contains(&key)
}

fn sanitize_playlist_id(id: &str) -> String {
    id.chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() || character == '_' || character == '-' {
                character
            } else {
                '_'
            }
        })
        .collect()
}

fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

fn json_number(value: f64) -> Value {
    if value.is_finite() && value >= 0.0 && value.fract() == 0.0 && value <= (u64::MAX as f64) {
        Value::Number(Number::from(value as u64))
    } else if let Some(num) = Number::from_f64(value) {
        Value::Number(num)
    } else {
        Value::Number(Number::from(0))
    }
}

fn nonnegative(value: Option<&Value>, fallback: f64) -> f64 {
    match value.and_then(Value::as_f64) {
        Some(number) if number.is_finite() && number >= 0.0 => number,
        _ => fallback,
    }
}

fn normalize_counters(raw: Option<&Map<String, Value>>) -> Map<String, Value> {
    let mut normalized = Map::new();
    for key in COUNTERS {
        let value = nonnegative(raw.and_then(|map| map.get(key)), 0.0);
        normalized.insert(key.to_string(), json_number(value));
    }
    normalized
}

fn normalize_string_list(raw: Option<&Value>) -> Vec<String> {
    let Some(items) = raw.and_then(Value::as_array) else {
        return Vec::new();
    };
    items
        .iter()
        .filter_map(Value::as_str)
        .filter(|entry| !entry.trim().is_empty())
        .map(ToString::to_string)
        .collect()
}

fn dedupe_strings(first: &[String], second: &[String]) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut merged = Vec::new();
    for item in first.iter().chain(second.iter()) {
        if seen.insert(item.clone()) {
            merged.push(item.clone());
        }
    }
    merged
}

fn normalize_listen(raw: &Value) -> Option<Map<String, Value>> {
    let obj = raw.as_object()?;
    let track_id = obj.get("trackId").and_then(Value::as_str)?;
    if track_id.is_empty() {
        return None;
    }

    let duration_ms = nonnegative(obj.get("durationMs"), DEFAULT_DURATION_MS);
    let play_count = nonnegative(obj.get("playCount"), 1.0);

    let mut contributions = Map::new();
    if let Some(raw_contributions) = obj.get("contributions").and_then(Value::as_object) {
        for (device, counters) in raw_contributions {
            contributions.insert(
                device.clone(),
                Value::Object(normalize_counters(counters.as_object())),
            );
        }
    } else {
        let mut legacy_raw = Map::new();
        legacy_raw.insert("playCount".to_string(), json_number(play_count));
        if let Some(skip) = obj.get("skipCount") {
            legacy_raw.insert("skipCount".to_string(), skip.clone());
        }
        if let Some(imm) = obj.get("immediateSkipCount") {
            legacy_raw.insert("immediateSkipCount".to_string(), imm.clone());
        }
        let listen_ms = nonnegative(
            obj.get("totalListenMs"),
            play_count * duration_ms * LEGACY_COMPLETION,
        );
        legacy_raw.insert("totalListenMs".to_string(), json_number(listen_ms));
        contributions.insert(
            "legacy".to_string(),
            Value::Object(normalize_counters(Some(&legacy_raw))),
        );
    }

    let mut totals = Map::new();
    for key in COUNTERS {
        let sum: f64 = contributions
            .values()
            .filter_map(Value::as_object)
            .map(|counters| nonnegative(counters.get(key), 0.0))
            .sum();
        totals.insert(key.to_string(), json_number(sum));
    }

    let genres = normalize_string_list(obj.get("genres"));
    let collaborators = normalize_string_list(obj.get("collaborators"));

    let last_played_at = nonnegative(obj.get("lastPlayedAt"), 0.0);
    let first_played_at = nonnegative(obj.get("firstPlayedAt"), last_played_at);
    let title = obj
        .get("title")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let artist = obj
        .get("artist")
        .and_then(Value::as_str)
        .unwrap_or("Unknown")
        .to_string();

    let mut result = Map::new();
    result.insert("trackId".to_string(), Value::String(track_id.to_string()));
    result.insert("title".to_string(), Value::String(title));
    result.insert("artist".to_string(), Value::String(artist));
    result.insert("durationMs".to_string(), json_number(duration_ms));
    result.insert("firstPlayedAt".to_string(), json_number(first_played_at));
    result.insert("lastPlayedAt".to_string(), json_number(last_played_at));

    if let Some(source) = obj.get("source").filter(|val| is_truthy(val)) {
        result.insert("source".to_string(), source.clone());
    }
    if let Some(artist_source) = obj.get("artistSource").filter(|val| is_truthy(val)) {
        result.insert("artistSource".to_string(), artist_source.clone());
    }
    if !genres.is_empty() {
        result.insert(
            "genres".to_string(),
            Value::Array(genres.into_iter().map(Value::String).collect()),
        );
    }
    if !collaborators.is_empty() {
        result.insert(
            "collaborators".to_string(),
            Value::Array(collaborators.into_iter().map(Value::String).collect()),
        );
    }
    result.insert("contributions".to_string(), Value::Object(contributions));
    for (key, value) in totals {
        result.insert(key, value);
    }

    Some(result)
}

fn is_truthy(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(flag) => *flag,
        Value::Number(num) => num.as_f64().is_some_and(|n| n != 0.0 && !n.is_nan()),
        Value::String(text) => !text.is_empty(),
        Value::Array(_) | Value::Object(_) => true,
    }
}

pub fn merge_listen_records(local: &[Value], remote: &[Value]) -> Vec<Value> {
    let mut records: HashMap<String, Map<String, Value>> = HashMap::new();

    for raw in local.iter().chain(remote.iter()) {
        let Some(incoming) = normalize_listen(raw) else {
            continue;
        };
        let track_id = incoming
            .get("trackId")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();

        let Some(existing) = records.get(&track_id).cloned() else {
            records.insert(track_id, incoming);
            continue;
        };

        let mut contributions = existing
            .get("contributions")
            .and_then(Value::as_object)
            .cloned()
            .unwrap_or_default();

        if let Some(incoming_contributions) =
            incoming.get("contributions").and_then(Value::as_object)
        {
            for (device, counters_val) in incoming_contributions {
                let existing_device = contributions
                    .get(device)
                    .and_then(Value::as_object)
                    .cloned();
                let incoming_device = counters_val.as_object();
                let mut merged_device = Map::new();
                for key in COUNTERS {
                    let prev = nonnegative(
                        existing_device.as_ref().and_then(|map| map.get(key)),
                        0.0,
                    );
                    let next = nonnegative(incoming_device.and_then(|map| map.get(key)), 0.0);
                    merged_device.insert(key.to_string(), json_number(prev.max(next)));
                }
                contributions.insert(device.clone(), Value::Object(merged_device));
            }
        }

        let existing_last = nonnegative(existing.get("lastPlayedAt"), 0.0);
        let incoming_last = nonnegative(incoming.get("lastPlayedAt"), 0.0);
        let existing_first = nonnegative(existing.get("firstPlayedAt"), 0.0);
        let incoming_first = nonnegative(incoming.get("firstPlayedAt"), 0.0);

        let latest = if incoming_last > existing_last {
            &incoming
        } else {
            &existing
        };

        let merged_genres = dedupe_strings(
            &normalize_string_list(existing.get("genres")),
            &normalize_string_list(incoming.get("genres")),
        );
        let merged_collaborators = dedupe_strings(
            &normalize_string_list(existing.get("collaborators")),
            &normalize_string_list(incoming.get("collaborators")),
        );

        let mut combined = existing.clone();
        for (key, value) in latest {
            combined.insert(key.clone(), value.clone());
        }

        let resolved_source = latest
            .get("source")
            .or_else(|| existing.get("source"))
            .or_else(|| incoming.get("source"))
            .cloned();
        if let Some(source) = resolved_source {
            combined.insert("source".to_string(), source);
        }

        let resolved_artist_source = latest
            .get("artistSource")
            .or_else(|| existing.get("artistSource"))
            .or_else(|| incoming.get("artistSource"))
            .cloned();
        if let Some(artist_source) = resolved_artist_source {
            combined.insert("artistSource".to_string(), artist_source);
        }

        if merged_genres.is_empty() {
            combined.remove("genres");
        } else {
            combined.insert(
                "genres".to_string(),
                Value::Array(merged_genres.into_iter().map(Value::String).collect()),
            );
        }

        if merged_collaborators.is_empty() {
            combined.remove("collaborators");
        } else {
            combined.insert(
                "collaborators".to_string(),
                Value::Array(
                    merged_collaborators
                        .into_iter()
                        .map(Value::String)
                        .collect(),
                ),
            );
        }

        combined.insert("contributions".to_string(), Value::Object(contributions));
        combined.insert(
            "firstPlayedAt".to_string(),
            json_number(existing_first.min(incoming_first)),
        );
        combined.insert(
            "lastPlayedAt".to_string(),
            json_number(existing_last.max(incoming_last)),
        );

        if let Some(normalized) = normalize_listen(&Value::Object(combined)) {
            records.insert(track_id, normalized);
        }
    }

    let mut values: Vec<Map<String, Value>> = records.into_values().collect();
    values.sort_by(|first, second| {
        let first_last = nonnegative(first.get("lastPlayedAt"), 0.0);
        let second_last = nonnegative(second.get("lastPlayedAt"), 0.0);
        second_last
            .total_cmp(&first_last)
            .then_with(|| {
                let first_id = first.get("trackId").and_then(Value::as_str).unwrap_or("");
                let second_id = second.get("trackId").and_then(Value::as_str).unwrap_or("");
                first_id.cmp(second_id)
            })
    });

    values.into_iter().map(Value::Object).collect()
}

fn read_json_file(app_data: &Path, filename: &str, default_value: Value) -> Value {
    let file_path = app_data.join(filename);
    let Ok(content) = fs::read_to_string(&file_path) else {
        return default_value;
    };
    serde_json::from_str(&content).unwrap_or(default_value)
}

fn write_json_file(app_data: &Path, filename: &str, data: &Value) -> Result<(), String> {
    let file_path = app_data.join(filename);
    if let Some(parent) = file_path.parent() {
        fs::create_dir_all(parent).map_err(|err| format!("Failed creating dir: {err}"))?;
    }
    let serialized = serde_json::to_string_pretty(data)
        .map_err(|err| format!("Failed serializing {filename}: {err}"))?;
    let mut temp_os = file_path.as_os_str().to_os_string();
    temp_os.push(".tmp");
    let temp_path = PathBuf::from(temp_os);

    fs::write(&temp_path, &serialized)
        .map_err(|err| format!("Failed writing {filename}: {err}"))?;
    if fs::rename(&temp_path, &file_path).is_err() {
        fs::write(&file_path, &serialized)
            .map_err(|err| format!("Failed replacing {filename}: {err}"))?;
        let _ = fs::remove_file(&temp_path);
    }
    Ok(())
}

fn read_playlists(app_data: &Path) -> Vec<Value> {
    let playlists_dir = app_data.join("playlists");
    let mut result = Vec::new();
    let Ok(entries) = fs::read_dir(&playlists_dir) else {
        return result;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if !name.ends_with(".json") || name == "index.json" {
            continue;
        }
        let Ok(content) = fs::read_to_string(&path) else {
            continue;
        };
        let Ok(parsed) = serde_json::from_str::<Value>(&content) else {
            continue;
        };
        let playlist = parsed
            .get("playlist")
            .cloned()
            .unwrap_or(parsed);
        if let Some(obj) = playlist.as_object() {
            if obj.get("name").is_some_and(is_truthy) || obj.get("id").is_some_and(is_truthy) {
                result.push(playlist);
            }
        }
    }
    result
}

fn read_playlist_index(app_data: &Path) -> Vec<Value> {
    let index_file = app_data.join("playlists").join("index.json");
    let Ok(content) = fs::read_to_string(index_file) else {
        return Vec::new();
    };
    let Ok(parsed) = serde_json::from_str::<Value>(&content) else {
        return Vec::new();
    };
    parsed
        .get("entries")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default()
}

fn get_full_sync_payload(app_data: &Path) -> Value {
    let raw_favs = read_json_file(app_data, "favorites.json", json!({}));
    let raw_settings = read_json_file(app_data, "settings.json", json!({}));
    let raw_queue = read_json_file(app_data, "queue.json", json!({}));
    let raw_plugins = read_json_file(app_data, "plugins.json", json!({}));
    let raw_active_providers = read_json_file(app_data, "active-providers.json", json!({}));

    let active_providers = raw_active_providers
        .get("active")
        .filter(|val| val.is_object())
        .cloned()
        .unwrap_or(raw_active_providers);

    let playlists = read_playlists(app_data);
    let playlist_index = read_playlist_index(app_data);
    let user_profile = read_json_file(app_data, "user_profile.json", json!({ "listens": [] }));
    let synced_profile =
        read_json_file(app_data, "user_profile_sync.json", json!({ "listens": [] }));

    let merged_blacklist_tracks = dedupe_strings(
        &normalize_string_list(user_profile.get("blacklistedTracks")),
        &normalize_string_list(synced_profile.get("blacklistedTracks")),
    );
    let merged_blacklist_artists = dedupe_strings(
        &normalize_string_list(user_profile.get("blacklistedArtists")),
        &normalize_string_list(synced_profile.get("blacklistedArtists")),
    );

    let raw_sync_config = read_json_file(app_data, "p2p_sync.json", json!({}));

    let tracks = raw_favs
        .get("favorites.tracks")
        .cloned()
        .unwrap_or_else(|| json!([]));
    let artists = raw_favs
        .get("favorites.artists")
        .cloned()
        .unwrap_or_else(|| json!([]));
    let albums = raw_favs
        .get("favorites.albums")
        .cloned()
        .unwrap_or_else(|| json!([]));
    let deleted_keys = raw_favs
        .get("favorites.deletedKeys")
        .cloned()
        .unwrap_or_else(|| json!({}));

    let local_listens = user_profile
        .get("listens")
        .and_then(Value::as_array)
        .map(Vec::as_slice)
        .unwrap_or(&[]);
    let synced_listens = synced_profile
        .get("listens")
        .and_then(Value::as_array)
        .map(Vec::as_slice)
        .unwrap_or(&[]);
    let merged_profile = merge_listen_records(local_listens, synced_listens);

    json!({
        "favorites": {
            "tracks": tracks,
            "artists": artists,
            "albums": albums,
            "deletedKeys": deleted_keys,
        },
        "settings": raw_settings,
        "plugins": raw_plugins,
        "activeProviders": active_providers,
        "p2p_sync": raw_sync_config,
        "queue": raw_queue,
        "playlists": playlists,
        "playlistIndex": playlist_index,
        "user_profile": merged_profile,
        "blacklist": {
            "tracks": merged_blacklist_tracks,
            "artists": merged_blacklist_artists,
        },
        "timestamp": now_millis(),
    })
}

fn cors_headers(headers: &mut HeaderMap) {
    headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*".parse().unwrap());
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_METHODS,
        "GET, POST, OPTIONS".parse().unwrap(),
    );
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_HEADERS,
        "Content-Type".parse().unwrap(),
    );
}

fn json_response(status: StatusCode, payload: &Value) -> Response<Body> {
    let body = serde_json::to_string(payload).unwrap_or_else(|_| "{}".to_string());
    let mut response = Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(body))
        .unwrap();
    cors_headers(response.headers_mut());
    response
}

async fn options_handler() -> Response<Body> {
    let mut response = Response::builder()
        .status(StatusCode::NO_CONTENT)
        .body(Body::empty())
        .unwrap();
    cors_headers(response.headers_mut());
    response
}

async fn health_handler() -> Response<Body> {
    json_response(
        StatusCode::OK,
        &json!({ "status": "ok", "server": "aurora-p2p-sync" }),
    )
}

async fn sync_handler(State(state): State<SyncState>) -> Response<Body> {
    let app_data = Arc::clone(&state.app_data);
    let payload = tokio::task::spawn_blocking(move || get_full_sync_payload(&app_data))
        .await
        .unwrap_or_else(|_| json!({}));
    json_response(StatusCode::OK, &payload)
}

async fn settings_handler(State(state): State<SyncState>) -> Response<Body> {
    let app_data = Arc::clone(&state.app_data);
    let payload =
        tokio::task::spawn_blocking(move || read_json_file(&app_data, "settings.json", json!({})))
            .await
            .unwrap_or_else(|_| json!({}));
    json_response(StatusCode::OK, &payload)
}

async fn queue_handler(State(state): State<SyncState>) -> Response<Body> {
    let app_data = Arc::clone(&state.app_data);
    let payload =
        tokio::task::spawn_blocking(move || read_json_file(&app_data, "queue.json", json!({})))
            .await
            .unwrap_or_else(|_| json!({}));
    json_response(StatusCode::OK, &payload)
}

async fn events_handler(State(state): State<SyncState>) -> Response<Body> {
    let rx = state.tx.subscribe();
    let cancel = state.cancel.clone();
    let app_data = Arc::clone(&state.app_data);

    let initial = stream::once(async {
        Ok::<String, Infallible>("event: connected\ndata: {}\n\n".to_string())
    });

    let updates = stream::unfold(
        (
            rx,
            cancel,
            app_data,
            tokio::time::interval_at(
                tokio::time::Instant::now() + Duration::from_secs(SSE_KEEPALIVE_SECS),
                Duration::from_secs(SSE_KEEPALIVE_SECS),
            ),
        ),
        |(mut rx, cancel, app_data, mut keepalive)| async move {
            keepalive.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            tokio::select! {
                _ = cancel.cancelled() => None,
                recv_result = rx.recv() => {
                    match recv_result {
                        Ok(payload) => {
                            let event = format!("event: sync:update\ndata: {payload}\n\n");
                            Some((Ok::<String, Infallible>(event), (rx, cancel, app_data, keepalive)))
                        }
                        Err(broadcast::error::RecvError::Lagged(_)) => {
                            let data_dir = Arc::clone(&app_data);
                            let fresh = tokio::task::spawn_blocking(move || {
                                serde_json::to_string(&get_full_sync_payload(&data_dir)).unwrap_or_else(|_| "{}".to_string())
                            }).await.unwrap_or_else(|_| "{}".to_string());
                            let event = format!("event: sync:update\ndata: {fresh}\n\n");
                            Some((Ok::<String, Infallible>(event), (rx, cancel, app_data, keepalive)))
                        }
                        Err(broadcast::error::RecvError::Closed) => None,
                    }
                }
                _ = keepalive.tick() => {
                    Some((Ok::<String, Infallible>(": keepalive\n\n".to_string()), (rx, cancel, app_data, keepalive)))
                }
            }
        },
    );

    let full_stream = futures::StreamExt::chain(initial, updates);
    let mut response = Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, "text/event-stream")
        .header(header::CACHE_CONTROL, "no-cache")
        .header(header::CONNECTION, "keep-alive")
        .body(Body::from_stream(full_stream))
        .unwrap();
    cors_headers(response.headers_mut());
    response
}

fn broadcast_update(state: &SyncState) {
    if state.tx.receiver_count() == 0 {
        return;
    }
    let payload = get_full_sync_payload(&state.app_data);
    if let Ok(serialized) = serde_json::to_string(&payload) {
        let _ = state.tx.send(serialized);
    }
}

fn apply_sync_push(app_data: &Path, push_data: &Map<String, Value>) -> Result<bool, String> {
    let mut profile_changed = false;
    let mut blacklist_changed = false;
    let mut deleted_playlists_pushed = false;

    if let Some(favorites) = push_data.get("favorites").and_then(Value::as_object) {
        let mut current_favs = read_json_file(app_data, "favorites.json", json!({}));
        let favs_map = current_favs
            .as_object_mut()
            .expect("favorites.json default is object");
        if let Some(tracks) = favorites.get("tracks").filter(|val| is_truthy(val)) {
            favs_map.insert("favorites.tracks".to_string(), tracks.clone());
        }
        if let Some(artists) = favorites.get("artists").filter(|val| is_truthy(val)) {
            favs_map.insert("favorites.artists".to_string(), artists.clone());
        }
        if let Some(albums) = favorites.get("albums").filter(|val| is_truthy(val)) {
            favs_map.insert("favorites.albums".to_string(), albums.clone());
        }
        if let Some(deleted_keys) = favorites.get("deletedKeys").and_then(Value::as_object) {
            let mut existing_deleted = favs_map
                .get("favorites.deletedKeys")
                .and_then(Value::as_object)
                .cloned()
                .unwrap_or_default();
            for (key, timestamp) in deleted_keys {
                let incoming_ts = timestamp.as_f64().unwrap_or(0.0);
                let current_ts = existing_deleted.get(key).and_then(Value::as_f64);
                if current_ts.is_none() || current_ts < Some(incoming_ts) {
                    existing_deleted.insert(key.clone(), timestamp.clone());
                }
            }
            favs_map.insert(
                "favorites.deletedKeys".to_string(),
                Value::Object(existing_deleted),
            );
        }
        write_json_file(app_data, "favorites.json", &current_favs)?;
    }

    if let Some(settings) = push_data.get("settings").and_then(Value::as_object) {
        let mut current_settings = read_json_file(app_data, "settings.json", json!({}));
        let settings_map = current_settings
            .as_object_mut()
            .expect("settings.json default is object");
        for (setting_key, setting_val) in settings {
            if !is_device_specific_setting(setting_key) {
                settings_map.insert(setting_key.clone(), setting_val.clone());
            }
        }
        write_json_file(app_data, "settings.json", &current_settings)?;
    }

    if let Some(playlists) = push_data.get("playlists").and_then(Value::as_array) {
        let playlists_dir = app_data.join("playlists");
        fs::create_dir_all(&playlists_dir)
            .map_err(|err| format!("Failed creating playlists dir: {err}"))?;

        let existing_index = read_playlist_index(app_data);
        let mut entries_by_id: HashMap<String, Value> = HashMap::new();
        let mut entry_order: Vec<String> = Vec::new();
        for existing_entry in existing_index {
            if let Some(id) = existing_entry.get("id").and_then(Value::as_str) {
                if !id.is_empty() {
                    if !entries_by_id.contains_key(id) {
                        entry_order.push(id.to_string());
                    }
                    entries_by_id.insert(id.to_string(), existing_entry);
                }
            }
        }

        let now_iso = Utc::now().to_rfc3339();
        for raw_pl in playlists {
            let pl = raw_pl.get("playlist").unwrap_or(raw_pl);
            let Some(pl_obj) = pl.as_object() else {
                continue;
            };
            let Some(pl_name) = pl_obj.get("name").and_then(Value::as_str) else {
                continue;
            };
            let Some(pl_id) = pl_obj.get("id").and_then(Value::as_str) else {
                continue;
            };
            if pl_name.is_empty() || pl_id.is_empty() {
                continue;
            }
            let safe_id = sanitize_playlist_id(pl_id);
            if safe_id.is_empty() {
                continue;
            }

            let mut normalized_playlist = pl_obj.clone();
            normalized_playlist.insert("id".to_string(), Value::String(safe_id.clone()));

            let playlist_rel = format!("playlists/{safe_id}.json");
            write_json_file(
                app_data,
                &playlist_rel,
                &json!({ "playlist": normalized_playlist }),
            )?;

            let items = pl_obj
                .get("items")
                .and_then(Value::as_array)
                .map(Vec::as_slice)
                .unwrap_or(&[]);
            let thumbnails: Vec<Value> = pl_obj
                .get("artwork")
                .and_then(|artwork| artwork.get("items"))
                .and_then(Value::as_array)
                .map(|art_items| {
                    art_items
                        .iter()
                        .map(|item| item.get("url").cloned().unwrap_or(Value::Null))
                        .collect()
                })
                .unwrap_or_default();
            let total_duration_ms: f64 = items
                .iter()
                .map(|item| {
                    item.get("track")
                        .and_then(|track| track.get("durationMs"))
                        .and_then(Value::as_f64)
                        .unwrap_or(0.0)
                })
                .sum();

            let created_at = pl_obj
                .get("createdAtIso")
                .and_then(Value::as_str)
                .filter(|val| !val.is_empty())
                .unwrap_or(&now_iso);
            let modified_at = pl_obj
                .get("lastModifiedIso")
                .and_then(Value::as_str)
                .filter(|val| !val.is_empty())
                .unwrap_or(&now_iso);
            let is_read_only = pl_obj.get("isReadOnly").is_some_and(is_truthy);

            if !entries_by_id.contains_key(&safe_id) {
                entry_order.push(safe_id.clone());
            }
            entries_by_id.insert(
                safe_id.clone(),
                json!({
                    "id": safe_id,
                    "name": pl_name,
                    "itemCount": items.len(),
                    "createdAtIso": created_at,
                    "lastModifiedIso": modified_at,
                    "isReadOnly": is_read_only,
                    "thumbnails": thumbnails,
                    "totalDurationMs": json_number(total_duration_ms),
                }),
            );
        }

        if !entries_by_id.is_empty() {
            let ordered_entries: Vec<Value> = entry_order
                .into_iter()
                .filter_map(|id| entries_by_id.remove(&id))
                .collect();
            write_json_file(
                app_data,
                "playlists/index.json",
                &json!({ "entries": ordered_entries }),
            )?;
        }
    }

    if let Some(deleted_playlists) = push_data.get("deletedPlaylists").and_then(Value::as_object) {
        deleted_playlists_pushed = true;
        let playlists_dir = app_data.join("playlists");
        let deleted_keys: HashSet<String> = deleted_playlists
            .keys()
            .map(|key| key.trim().to_lowercase())
            .collect();

        if let Ok(entries) = fs::read_dir(&playlists_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                let Some(file_name) = path.file_name().and_then(|n| n.to_str()) else {
                    continue;
                };
                if !file_name.ends_with(".json") || file_name == "index.json" {
                    continue;
                }
                let id = file_name
                    .trim_end_matches(".json")
                    .trim()
                    .to_lowercase();
                let mut should_delete = deleted_keys.contains(&id);
                if !should_delete {
                    if let Ok(content) = fs::read_to_string(&path) {
                        if let Ok(parsed) = serde_json::from_str::<Value>(&content) {
                            let pl_name = parsed
                                .get("playlist")
                                .and_then(|pl| pl.get("name"))
                                .or_else(|| parsed.get("name"))
                                .and_then(Value::as_str)
                                .unwrap_or("")
                                .trim()
                                .to_lowercase();
                            if !pl_name.is_empty()
                                && (deleted_keys.contains(&pl_name)
                                    || deleted_keys.contains(&format!("synced-{pl_name}")))
                            {
                                should_delete = true;
                            }
                        }
                    }
                }
                if should_delete {
                    let _ = fs::remove_file(&path);
                }
            }
        }

        let mut current_index =
            read_json_file(app_data, "playlists/index.json", json!({ "entries": [] }));
        if let Some(entries) = current_index
            .get_mut("entries")
            .and_then(Value::as_array_mut)
        {
            entries.retain(|entry| {
                let entry_id = entry
                    .get("id")
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .trim()
                    .to_lowercase();
                let entry_name = entry
                    .get("name")
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .trim()
                    .to_lowercase();
                !deleted_keys.contains(&entry_id)
                    && !deleted_keys.contains(&entry_name)
                    && !deleted_keys.contains(&format!("synced-{entry_name}"))
            });
            write_json_file(app_data, "playlists/index.json", &current_index)?;
        }
    }

    if let Some(incoming_profile) = push_data.get("user_profile").and_then(Value::as_array) {
        let local_profile =
            read_json_file(app_data, "user_profile.json", json!({ "listens": [] }));
        let mut synced_profile =
            read_json_file(app_data, "user_profile_sync.json", json!({ "listens": [] }));
        let local_listens = local_profile
            .get("listens")
            .and_then(Value::as_array)
            .map(Vec::as_slice)
            .unwrap_or(&[]);
        let synced_listens = synced_profile
            .get("listens")
            .and_then(Value::as_array)
            .map(Vec::as_slice)
            .unwrap_or(&[]);
        let intermediate = merge_listen_records(local_listens, synced_listens);
        let merged = merge_listen_records(&intermediate, incoming_profile);
        let merged_val = Value::Array(merged);
        if synced_profile.get("listens") != Some(&merged_val) {
            if let Some(obj) = synced_profile.as_object_mut() {
                obj.insert("listens".to_string(), merged_val);
            }
            write_json_file(app_data, "user_profile_sync.json", &synced_profile)?;
            profile_changed = true;
        }
    }

    if let Some(blacklist) = push_data.get("blacklist").and_then(Value::as_object) {
        let mut synced_profile =
            read_json_file(app_data, "user_profile_sync.json", json!({ "listens": [] }));
        let user_profile =
            read_json_file(app_data, "user_profile.json", json!({ "listens": [] }));

        let current_synced_tracks = normalize_string_list(synced_profile.get("blacklistedTracks"));
        let current_synced_artists =
            normalize_string_list(synced_profile.get("blacklistedArtists"));
        let current_local_tracks = normalize_string_list(user_profile.get("blacklistedTracks"));
        let current_local_artists = normalize_string_list(user_profile.get("blacklistedArtists"));

        let incoming_tracks = normalize_string_list(blacklist.get("tracks"));
        let incoming_artists: Vec<String> = normalize_string_list(blacklist.get("artists"))
            .into_iter()
            .map(|artist| artist.trim().to_lowercase())
            .collect();

        let merged_tracks = dedupe_strings(
            &dedupe_strings(&current_synced_tracks, &current_local_tracks),
            &incoming_tracks,
        );
        let merged_artists = dedupe_strings(
            &dedupe_strings(&current_synced_artists, &current_local_artists),
            &incoming_artists,
        );

        if merged_tracks.len() != current_synced_tracks.len()
            || merged_artists.len() != current_synced_artists.len()
        {
            if let Some(obj) = synced_profile.as_object_mut() {
                obj.insert(
                    "blacklistedTracks".to_string(),
                    Value::Array(merged_tracks.into_iter().map(Value::String).collect()),
                );
                obj.insert(
                    "blacklistedArtists".to_string(),
                    Value::Array(merged_artists.into_iter().map(Value::String).collect()),
                );
            }
            write_json_file(app_data, "user_profile_sync.json", &synced_profile)?;
            blacklist_changed = true;
        }
    }

    if let Some(plugins) = push_data.get("plugins").and_then(Value::as_object) {
        let mut current_plugins = read_json_file(app_data, "plugins.json", json!({}));
        if let Some(current_map) = current_plugins.as_object_mut() {
            for (key, value) in plugins {
                current_map.insert(key.clone(), value.clone());
            }
        }
        write_json_file(app_data, "plugins.json", &current_plugins)?;
    }

    if let Some(active_providers) = push_data
        .get("activeProviders")
        .and_then(Value::as_object)
    {
        let raw_current_active = read_json_file(app_data, "active-providers.json", json!({}));
        let mut current_map = raw_current_active
            .get("active")
            .and_then(Value::as_object)
            .cloned()
            .or_else(|| raw_current_active.as_object().cloned())
            .unwrap_or_default();
        current_map.remove("active");

        let incoming_map = active_providers
            .get("active")
            .and_then(Value::as_object)
            .unwrap_or(active_providers);
        for (key, value) in incoming_map {
            current_map.insert(key.clone(), value.clone());
        }
        write_json_file(
            app_data,
            "active-providers.json",
            &json!({ "active": current_map }),
        )?;
    }

    let has_other_keys = push_data
        .keys()
        .any(|key| key != "user_profile" && key != "blacklist");
    Ok(profile_changed || blacklist_changed || deleted_playlists_pushed || has_other_keys)
}

async fn push_handler(State(state): State<SyncState>, body: Body) -> Response<Body> {
    let bytes = match axum::body::to_bytes(body, MAX_BODY_BYTES).await {
        Ok(bytes) => bytes,
        Err(_) => {
            return json_response(
                StatusCode::PAYLOAD_TOO_LARGE,
                &json!({ "error": "Payload too large" }),
            );
        }
    };

    let parsed: Value = match serde_json::from_slice(&bytes) {
        Ok(value) => value,
        Err(err) => {
            return json_response(
                StatusCode::BAD_REQUEST,
                &json!({ "error": err.to_string() }),
            );
        }
    };

    let Some(push_map) = parsed.as_object().cloned() else {
        return json_response(
            StatusCode::BAD_REQUEST,
            &json!({ "error": "Expected JSON object" }),
        );
    };

    let _guard = state.write_lock.lock().await;
    let app_data = Arc::clone(&state.app_data);
    let result = tokio::task::spawn_blocking(move || apply_sync_push(&app_data, &push_map)).await;

    match result {
        Ok(Ok(should_broadcast)) => {
            if should_broadcast {
                let state_clone = state.clone();
                tokio::task::spawn_blocking(move || broadcast_update(&state_clone));
            }
            json_response(StatusCode::OK, &json!({ "success": true }))
        }
        Ok(Err(message)) => json_response(StatusCode::BAD_REQUEST, &json!({ "error": message })),
        Err(err) => json_response(
            StatusCode::INTERNAL_SERVER_ERROR,
            &json!({ "error": err.to_string() }),
        ),
    }
}

async fn fallback_handler(method: Method) -> Response<Body> {
    if method == Method::OPTIONS {
        return options_handler().await;
    }
    json_response(StatusCode::NOT_FOUND, &json!({ "error": "Not found" }))
}

fn snapshot_watch_state(app_data: &Path) -> Vec<(String, u64, u128)> {
    let mut snapshot = Vec::new();
    if let Ok(entries) = fs::read_dir(app_data) {
        for entry in entries.flatten() {
            let path = entry.path();
            let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
                continue;
            };
            if name == "p2p_sync.json" || !name.ends_with(".json") {
                continue;
            }
            if let Ok(meta) = entry.metadata() {
                let mtime = meta
                    .modified()
                    .ok()
                    .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                    .map(|d| d.as_nanos())
                    .unwrap_or(0);
                snapshot.push((name.to_string(), meta.len(), mtime));
            }
        }
    }
    let playlists_dir = app_data.join("playlists");
    if let Ok(entries) = fs::read_dir(playlists_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
                continue;
            };
            if !name.ends_with(".json") {
                continue;
            }
            if let Ok(meta) = entry.metadata() {
                let mtime = meta
                    .modified()
                    .ok()
                    .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                    .map(|d| d.as_nanos())
                    .unwrap_or(0);
                snapshot.push((format!("playlists/{name}"), meta.len(), mtime));
            }
        }
    }
    snapshot.sort();
    snapshot
}

async fn watch_app_data_changes(state: SyncState) {
    let mut interval = tokio::time::interval(Duration::from_millis(FILE_WATCH_INTERVAL_MS));
    interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
    let mut last_snapshot: Option<Vec<(String, u64, u128)>> = None;

    loop {
        tokio::select! {
            _ = state.cancel.cancelled() => break,
            _ = interval.tick() => {
                if state.tx.receiver_count() == 0 {
                    last_snapshot = None;
                    continue;
                }
                let app_data = Arc::clone(&state.app_data);
                let current = tokio::task::spawn_blocking(move || snapshot_watch_state(&app_data))
                    .await
                    .unwrap_or_default();
                if let Some(previous) = &last_snapshot {
                    if *previous != current {
                        let state_clone = state.clone();
                        let _ = tokio::task::spawn_blocking(move || broadcast_update(&state_clone)).await;
                    }
                }
                last_snapshot = Some(current);
            }
        }
    }
}

fn build_router(state: SyncState) -> axum::Router {
    axum::Router::new()
        .route("/api/health", get(health_handler).options(options_handler))
        .route(
            "/api/sync/events",
            get(events_handler).options(options_handler),
        )
        .route("/api/sync", get(sync_handler).options(options_handler))
        .route("/api/favorites", get(sync_handler).options(options_handler))
        .route(
            "/api/sync/push",
            post(push_handler).options(options_handler),
        )
        .route(
            "/api/settings",
            get(settings_handler).options(options_handler),
        )
        .route("/api/queue", get(queue_handler).options(options_handler))
        .fallback(fallback_handler)
        .with_state(state)
}

fn resolve_sync_port() -> u16 {
    std::env::var("AURORA_SYNC_PORT")
        .ok()
        .and_then(|value| value.parse::<u16>().ok())
        .unwrap_or(DEFAULT_SYNC_PORT)
}

fn resolve_app_data_dir(app: &AppHandle) -> PathBuf {
    if let Ok(override_dir) = std::env::var("AURORA_SYNC_APP_DATA") {
        if !override_dir.trim().is_empty() {
            return PathBuf::from(override_dir);
        }
    }
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
}

pub fn init_sync_server(app: &AppHandle) {
    let app_data = Arc::new(resolve_app_data_dir(app));
    let port = resolve_sync_port();
    let cancel = CancellationToken::new();
    let (tx, _) = broadcast::channel::<String>(16);

    let state = SyncState {
        app_data,
        tx,
        write_lock: Arc::new(Mutex::new(())),
        cancel: cancel.clone(),
    };

    app.manage(SyncServerHandle {
        cancel: cancel.clone(),
    });

    tauri::async_runtime::spawn(async move {
        let listener = match tokio::net::TcpListener::bind(format!("0.0.0.0:{port}")).await {
            Ok(listener) => listener,
            Err(err) => {
                log::error!("[SyncServer] Failed to bind native sync server on 0.0.0.0:{port}: {err}");
                return;
            }
        };

        let bound_port = listener.local_addr().map(|addr| addr.port()).unwrap_or(port);
        ACTIVE_SYNC_PORT.store(bound_port, Ordering::Relaxed);
        log::info!("[SyncServer] Native Rust sync server listening on http://0.0.0.0:{bound_port}");

        let watcher_state = state.clone();
        tauri::async_runtime::spawn(watch_app_data_changes(watcher_state));

        let router = build_router(state);
        let shutdown_token = cancel.clone();
        let _ = axum::serve(listener, router)
            .with_graceful_shutdown(async move {
                shutdown_token.cancelled().await;
            })
            .await;

        log::info!("[SyncServer] Native Rust sync server stopped");
    });
}

pub fn stop_sync_server(app: &AppHandle) {
    if let Some(state) = app.try_state::<SyncServerHandle>() {
        log::info!("[SyncServer] Stopping native Rust sync server");
        state.cancel.cancel();
    }
}

#[tauri::command]
#[specta::specta]
pub fn sync_server_info() -> SyncServerInfo {
    let local_ip = local_lan_ip()
        .map(|ip| ip.to_string())
        .unwrap_or_else(|| "127.0.0.1".to_string());

    SyncServerInfo {
        ip: local_ip,
        port: ACTIVE_SYNC_PORT.load(Ordering::Relaxed),
    }
}

#[derive(serde::Serialize, specta::Type)]
pub struct SyncServerInfo {
    pub ip: String,
    pub port: u16,
}

#[cfg(test)]
mod tests {
    use super::*;
    use futures::StreamExt;
    use tempfile::TempDir;

    async fn spawn_test_server(app_data: PathBuf) -> (u16, CancellationToken) {
        let cancel = CancellationToken::new();
        let (tx, _) = broadcast::channel::<String>(16);
        let state = SyncState {
            app_data: Arc::new(app_data),
            tx,
            write_lock: Arc::new(Mutex::new(())),
            cancel: cancel.clone(),
        };
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = listener.local_addr().unwrap().port();
        let router = build_router(state);
        let shutdown = cancel.clone();
        tokio::spawn(async move {
            let _ = axum::serve(listener, router)
                .with_graceful_shutdown(async move {
                    shutdown.cancelled().await;
                })
                .await;
        });
        (port, cancel)
    }

    #[test]
    fn sanitizes_playlist_ids_identically_to_node_server() {
        assert_eq!(sanitize_playlist_id("my-list_01"), "my-list_01");
        assert_eq!(sanitize_playlist_id("../evil/list!"), "___evil_list_");
    }

    #[test]
    fn merges_listen_records_across_devices_and_sorts_by_last_played() {
        let local = vec![json!({
            "trackId": "track-a",
            "title": "Old Title",
            "artist": "Artist A",
            "durationMs": 200000,
            "firstPlayedAt": 1000,
            "lastPlayedAt": 2000,
            "genres": ["rock"],
            "contributions": {
                "pc": { "playCount": 2, "skipCount": 0, "immediateSkipCount": 0, "totalListenMs": 300000 }
            }
        })];
        let remote = vec![
            json!({
                "trackId": "track-a",
                "title": "New Title",
                "artist": "Artist A",
                "durationMs": 200000,
                "firstPlayedAt": 1500,
                "lastPlayedAt": 5000,
                "genres": ["rock", "indie"],
                "contributions": {
                    "pc": { "playCount": 1, "skipCount": 1, "immediateSkipCount": 0, "totalListenMs": 150000 },
                    "mobile": { "playCount": 3, "skipCount": 0, "immediateSkipCount": 0, "totalListenMs": 500000 }
                }
            }),
            json!({
                "trackId": "track-b",
                "title": "Track B",
                "artist": "Artist B",
                "lastPlayedAt": 9000,
                "playCount": 2
            }),
        ];

        let merged = merge_listen_records(&local, &remote);
        assert_eq!(merged.len(), 2);
        assert_eq!(merged[0]["trackId"], "track-b");
        assert_eq!(merged[1]["trackId"], "track-a");
        assert_eq!(merged[1]["title"], "New Title");
        assert_eq!(merged[1]["firstPlayedAt"], 1000);
        assert_eq!(merged[1]["lastPlayedAt"], 5000);
        assert_eq!(merged[1]["playCount"], 5);
        assert_eq!(merged[1]["skipCount"], 1);
        assert_eq!(merged[1]["totalListenMs"], 800000);
        assert_eq!(merged[1]["genres"], json!(["rock", "indie"]));
    }

    #[tokio::test]
    async fn handles_health_push_sync_filtering_playlists_and_sse() {
        let temp_dir = TempDir::new().unwrap();
        let (port, cancel) = spawn_test_server(temp_dir.path().to_path_buf()).await;
        let client = reqwest::Client::new();
        let base = format!("http://127.0.0.1:{port}");

        let health = client.get(format!("{base}/api/health")).send().await.unwrap();
        assert_eq!(health.status(), StatusCode::OK);
        assert_eq!(
            health.headers().get("access-control-allow-origin").unwrap(),
            "*"
        );
        let health_json: Value = health.json().await.unwrap();
        assert_eq!(
            health_json,
            json!({ "status": "ok", "server": "aurora-p2p-sync" })
        );

        let sse_response = client
            .get(format!("{base}/api/sync/events"))
            .send()
            .await
            .unwrap();
        assert_eq!(sse_response.status(), StatusCode::OK);
        let mut sse_stream = sse_response.bytes_stream();
        let first_chunk = tokio::time::timeout(Duration::from_secs(2), sse_stream.next())
            .await
            .unwrap()
            .unwrap()
            .unwrap();
        assert!(String::from_utf8_lossy(&first_chunk).contains("event: connected"));

        let push_res = client
            .post(format!("{base}/api/sync/push"))
            .json(&json!({
                "favorites": {
                    "tracks": [{ "ref": { "title": "Song 1" }, "addedAtIso": "2026-12-01T00:00:00Z" }],
                    "deletedKeys": { "track::old": 100 }
                },
                "settings": {
                    "core.general.language": "es_ES",
                    "core.playback.volume": 90,
                    "volume": 50
                },
                "playlists": [{
                    "id": "road trip/1",
                    "name": "Road Trip",
                    "items": [{ "track": { "durationMs": 120000 } }]
                }],
                "blacklist": {
                    "tracks": ["bad-track"],
                    "artists": ["  Bad Artist "]
                },
                "user_profile": [{
                    "trackId": "t1",
                    "title": "Song 1",
                    "artist": "Artist 1",
                    "lastPlayedAt": 12345,
                    "playCount": 1
                }],
                "activeProviders": { "streaming": "ytmusic" }
            }))
            .send()
            .await
            .unwrap();
        assert_eq!(push_res.status(), StatusCode::OK);
        assert_eq!(push_res.json::<Value>().await.unwrap(), json!({ "success": true }));

        let second_chunk = tokio::time::timeout(Duration::from_secs(2), sse_stream.next())
            .await
            .unwrap()
            .unwrap()
            .unwrap();
        let second_text = String::from_utf8_lossy(&second_chunk);
        assert!(second_text.contains("event: sync:update"));
        assert!(second_text.contains("Song 1"));

        let sync_payload: Value = client
            .get(format!("{base}/api/sync"))
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        assert_eq!(sync_payload["settings"]["core.general.language"], "es_ES");
        assert!(sync_payload["settings"].get("core.playback.volume").is_none());
        assert!(sync_payload["settings"].get("volume").is_none());
        assert_eq!(sync_payload["playlists"][0]["id"], "road_trip_1");
        assert_eq!(sync_payload["playlistIndex"][0]["totalDurationMs"], 120000);
        assert_eq!(sync_payload["blacklist"]["artists"], json!(["bad artist"]));
        assert_eq!(sync_payload["activeProviders"]["streaming"], "ytmusic");

        let del_res = client
            .post(format!("{base}/api/sync/push"))
            .json(&json!({ "deletedPlaylists": { "Road Trip": 200 } }))
            .send()
            .await
            .unwrap();
        assert_eq!(del_res.status(), StatusCode::OK);

        let after_delete: Value = client
            .get(format!("{base}/api/sync"))
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        assert_eq!(after_delete["playlists"], json!([]));
        assert_eq!(after_delete["playlistIndex"], json!([]));

        let not_found = client.get(format!("{base}/api/unknown")).send().await.unwrap();
        assert_eq!(not_found.status(), StatusCode::NOT_FOUND);

        let bad_json = client
            .post(format!("{base}/api/sync/push"))
            .body("{invalid")
            .send()
            .await
            .unwrap();
        assert_eq!(bad_json.status(), StatusCode::BAD_REQUEST);

        cancel.cancel();
    }
}
