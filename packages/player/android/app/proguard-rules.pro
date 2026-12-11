# Keep all Aurora native classes, Capacitor plugins, services, receivers, and providers
-keep class com.auroraplayer.app.** { *; }

# Keep Capacitor bridge, plugin annotations, and plugin methods invoked via reflection
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @android.webkit.JavascriptInterface <methods>;
}

# Keep AndroidX Media and MediaSession classes used by Android Auto and Bluetooth controls
-keep class androidx.media.** { *; }
-keep class android.support.v4.media.** { *; }

# Keep Cordova compatibility layer if referenced by Capacitor
-keep class org.apache.cordova.** { *; }
-dontwarn org.apache.cordova.**
-dontwarn com.getcapacitor.**
