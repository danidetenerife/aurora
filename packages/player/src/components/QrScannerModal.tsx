import jsQR from 'jsqr';
import { Camera, RefreshCw, X } from 'lucide-react';
import { FC, useEffect, useRef, useState } from 'react';

import { Button } from '@aurora/ui';

type QrScannerModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onScan: (url: string) => void;
};

export const QrScannerModal: FC<QrScannerModalProps> = ({
  isOpen,
  onClose,
  onScan,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const animFrameId = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (animFrameId.current) {
        cancelAnimationFrame(animFrameId.current);
        animFrameId.current = null;
      }
      return;
    }

    let stream: MediaStream | null = null;

    const startCamera = async () => {
      try {
        setError(null);
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'environment',
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          scanLoop();
        }
      } catch {
        setError(
          'No se pudo acceder a la cámara. Por favor concede permisos de cámara.',
        );
      }
    };

    const scanLoop = () => {
      if (!videoRef.current || !canvasRef.current) {
        return;
      }

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      if (video.readyState === video.HAVE_ENOUGH_DATA && ctx) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });

        if (code && code.data) {
          const raw = code.data.trim();
          let parsedUrl = raw;

          if (raw.startsWith('aurora://')) {
            try {
              const urlObj = new URL(raw);
              const hostParam =
                urlObj.searchParams.get('host') ||
                urlObj.searchParams.get('url');
              const portParam = urlObj.searchParams.get('port') || '4120';
              if (hostParam) {
                parsedUrl = hostParam.startsWith('http')
                  ? hostParam
                  : `http://${hostParam}:${portParam}`;
              }
            } catch {
              // fallback to raw
            }
          }

          if (parsedUrl) {
            onScan(parsedUrl);
            onClose();
            return;
          }
        }
      }

      animFrameId.current = requestAnimationFrame(scanLoop);
    };

    void startCamera();

    return () => {
      if (animFrameId.current) {
        cancelAnimationFrame(animFrameId.current);
      }
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [isOpen, onScan, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#10131B]/90 p-4 backdrop-blur-xl">
        <div className="flex items-center gap-2.5">
          <div className="bg-primary/15 text-primary flex size-8 items-center justify-center rounded-xl">
            <Camera className="size-4" />
          </div>
          <h2 className="font-heading text-base font-bold">
            Escanear QR de Aurora PC
          </h2>
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={onClose}
          className="rounded-full text-white"
        >
          <X size={20} />
        </Button>
      </div>

      {/* Camera View / Scanner box */}
      <div className="relative flex flex-1 flex-col items-center justify-center p-4">
        {error ? (
          <div className="flex max-w-xs flex-col items-center gap-4 text-center">
            <p className="text-accent-red text-sm font-medium">{error}</p>
            <Button
              variant="default"
              onClick={() => {
                setError(null);
              }}
              className="gap-2 rounded-full"
            >
              <RefreshCw size={16} /> Reintentar
            </Button>
          </div>
        ) : (
          <div className="border-primary relative h-72 w-72 overflow-hidden rounded-3xl border-2 shadow-[0_0_28px_rgba(20,216,163,0.38)]">
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Scanning line animation */}
            <div className="pointer-events-none absolute inset-0">
              <div className="bg-primary h-0.5 w-full animate-pulse shadow-[0_0_10px_#14d8a3]" />
              <div className="border-primary absolute top-3 left-3 h-6 w-6 rounded-tl-lg border-t-2 border-l-2" />
              <div className="border-primary absolute top-3 right-3 h-6 w-6 rounded-tr-lg border-t-2 border-r-2" />
              <div className="border-primary absolute bottom-3 left-3 h-6 w-6 rounded-bl-lg border-b-2 border-l-2" />
              <div className="border-primary absolute right-3 bottom-3 h-6 w-6 rounded-br-lg border-r-2 border-b-2" />
            </div>
          </div>
        )}

        <p className="mt-6 max-w-xs text-center text-xs text-zinc-400">
          Apunta con la cámara al código QR que aparece en tu PC (icono de
          código QR en la barra superior de Aurora).
        </p>
      </div>
    </div>
  );
};
