import { useEffect, useRef, useState } from "react";
import { CircleAlert as AlertCircle, Camera, QrCode, ScanLine, X } from "lucide-react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import type { IScannerControls } from "@zxing/browser";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface QrScannerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMemberScanned?: (memberId: string) => void;
}

type ScanStatus = "idle" | "scanning" | "success" | "error";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function QrScannerModal({ open, onOpenChange, onMemberScanned }: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const [status, setStatus] = useState<ScanStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [scannedId, setScannedId] = useState<string | null>(null);

  const stopScanner = () => {
    if (controlsRef.current) {
      controlsRef.current.stop();
      controlsRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopScanner();
      return;
    }

    setStatus("scanning");
    setErrorMessage(null);
    setScannedId(null);

    let cancelled = false;
    const reader = new BrowserMultiFormatReader();

    const startScan = async () => {
      try {
        if (!videoRef.current) return;

        const controls = await reader.decodeFromVideoDevice(
          undefined,
          videoRef.current,
          (result, _err) => {
            if (cancelled) return;
            if (result) {
              const text = result.getText().trim();
              if (UUID_REGEX.test(text)) {
                setScannedId(text);
                setStatus("success");
                stopScanner();
                onMemberScanned?.(text);
              } else {
                setStatus("error");
                setErrorMessage("Invalid Member QR");
                stopScanner();
              }
            }
          }
        );
        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls;
      } catch (err) {
        if (cancelled) return;
        setStatus("error");
        const message =
          err instanceof Error ? err.message.toLowerCase() : "";
        if (
          message.includes("permission") ||
          message.includes("denied") ||
          message.includes("notallowed")
        ) {
          setErrorMessage(
            "Camera permission was denied. Please allow camera access and try again."
          );
        } else if (message.includes("notfound") || message.includes("notfounderror")) {
          setErrorMessage("No camera was found on this device.");
        } else {
          setErrorMessage(
            "Unable to access the camera. Please check your device settings and try again."
          );
        }
      }
    };

    void startScan();

    return () => {
      cancelled = true;
      stopScanner();
    };
  }, [open]);

  const handleClose = () => {
    stopScanner();
    setStatus("idle");
    setErrorMessage(null);
    setScannedId(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !value && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="size-5" />
            Scan Member QR
          </DialogTitle>
          <DialogDescription>
            Point the camera at the member's QR code from the Member Portal.
          </DialogDescription>
        </DialogHeader>

        {status === "success" && scannedId ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/40">
            <div className="flex size-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-400">
              <ScanLine className="size-5" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">
                QR scanned successfully
              </p>
              <p className="mt-1 font-mono text-xs text-emerald-700 dark:text-emerald-400">
                {scannedId}
              </p>
            </div>
          </div>
        ) : status === "error" ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-destructive/20 bg-destructive/5 p-4">
            <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="size-5" />
            </div>
            <p className="text-center text-sm text-destructive">
              {errorMessage ?? "Something went wrong while scanning."}
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="relative w-full overflow-hidden rounded-lg border bg-black">
              <video
                ref={videoRef}
                className="h-auto w-full"
                muted
                playsInline
              />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="size-40 rounded-lg border-2 border-white/80" />
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Camera className="size-4" />
              Scanning…
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} className="gap-2">
            <X className="size-4" />
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
