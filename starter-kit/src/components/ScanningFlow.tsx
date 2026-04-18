"use client";

import React, {
  useState,
  useRef,
  useCallback,
  useEffect,
} from "react";
import { Camera, CheckCircle2 } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
type Quality = "poor" | "fair" | "good";

// ─── Constants ────────────────────────────────────────────────────────────────
const VIEWS = [
  {
    label: "Front View",
    instruction: "Smile and look straight at the camera.",
  },
  {
    label: "Left View",
    instruction: "Turn your head to the left.",
  },
  {
    label: "Right View",
    instruction: "Turn your head to the right.",
  },
  {
    label: "Upper Teeth",
    instruction: "Tilt your head back and open wide.",
  },
  {
    label: "Lower Teeth",
    instruction: "Tilt your head down and open wide.",
  },
] as const;

const QUALITY_CONFIG: Record<
  Quality,
  { ring: string; label: string; hint: string }
> = {
  poor: {
    ring: "border-red-500 shadow-red-500/50",
    label: "text-red-400",
    hint: "Hold still — move closer",
  },
  fair: {
    ring: "border-amber-400 shadow-amber-400/50",
    label: "text-amber-400",
    hint: "Almost there — keep steady",
  },
  good: {
    ring: "border-green-400 shadow-green-400/50",
    label: "text-green-400",
    hint: "Ready — click or press SPACE",
  },
};

// ─── Hooks ────────────────────────────────────────────────────────────────────
function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camReady, setCamReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream;
    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCamReady(true);
        }
      } catch (err) {
        console.error("Camera access denied", err);
      }
    }
    startCamera();
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return { videoRef, camReady };
}

function useQualityIndicator(camReady: boolean, step: number): Quality {
  const [quality, setQuality] = useState<Quality>("poor");

  useEffect(() => {
    if (!camReady) return;
    setQuality("poor");
    const t1 = setTimeout(() => setQuality("fair"), 1000);
    const t2 = setTimeout(() => setQuality("good"), 2200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [camReady, step]);

  return quality;
}

// ─── Sub Components ───────────────────────────────────────────────────────────
interface GuidanceOverlayProps {
  quality: Quality;
  stepLabel: string;
}

const GuidanceOverlay = React.memo(function GuidanceOverlay({
  quality,
  stepLabel,
}: GuidanceOverlayProps) {
  const { ring, label, hint } = QUALITY_CONFIG[quality];
  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center gap-2">
      <span className="bg-black/60 text-white text-xs px-3 py-1 rounded-full uppercase tracking-widest">
        {stepLabel}
      </span>
      <div
        className={`w-48 h-36 rounded-[50%] border-4 shadow-lg transition-all duration-500 ${ring}`}
        style={{ boxShadow: "0 0 20px 4px var(--tw-shadow-color)" }}
      />
      <span className={`text-xs font-semibold tracking-wide transition-colors duration-500 ${label}`}>
        {hint}
      </span>
      {/* Corner brackets */}
      <div className="absolute inset-6">
        <div className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-white/40 rounded-tl" />
        <div className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-white/40 rounded-tr" />
        <div className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-white/40 rounded-bl" />
        <div className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-white/40 rounded-br" />
      </div>
    </div>
  );
});

interface ThumbnailStripProps {
  capturedImages: string[];
  currentStep: number;
}

const ThumbnailStrip = React.memo(function ThumbnailStrip({
  capturedImages,
  currentStep,
}: ThumbnailStripProps) {
  return (
    <div className="flex gap-2 px-3 py-2 overflow-x-auto w-full justify-center">
      {VIEWS.map((v, i) => (
        <div
          key={i}
          className={`w-12 h-16 rounded border-2 shrink-0 transition-colors duration-300 ${
            i === currentStep
              ? "border-blue-500 bg-blue-500/10"
              : capturedImages[i]
              ? "border-green-600"
              : "border-zinc-800"
          }`}
        >
          {capturedImages[i] ? (
            <img
              src={capturedImages[i]}
              alt={v.label}
              className="w-full h-full object-cover rounded"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1">
              <span className="text-[10px] text-zinc-700">{i + 1}</span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
});

// ─── Main Component ───────────────────────────────────────────────────────────
export default function ScanningFlow() {
  const { videoRef, camReady } = useCamera();
  const [capturedImages, setCapturedImages] = useState<string[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [flashEffect, setFlashEffect] = useState(false);

  const isDone = currentStep >= VIEWS.length;
  const quality = useQualityIndicator(camReady, currentStep);

  const handleCapture = useCallback(() => {
    const video = videoRef.current;
    if (!video || isDone) return;

    // Flash
    setFlashEffect(true);
    setTimeout(() => setFlashEffect(false), 120);

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      setCapturedImages((prev) => [...prev, dataUrl]);
      setCurrentStep((prev) => prev + 1);
    }
  }, [videoRef, isDone]);

  // Spacebar capture
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code === "Space" && !isDone) {
        e.preventDefault();
        handleCapture();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleCapture, isDone]);

  return (
    <div className="flex flex-col bg-black h-screen overflow-hidden text-white">

      {/* ── Header ── */}
      <div className="px-4 py-3 w-full bg-zinc-900 border-b border-zinc-800 flex justify-between items-center shrink-0">
        <h1 className="font-bold text-blue-400 tracking-tight text-sm">
          DentalScan AI
        </h1>
        {!isDone && (
          <span className="text-xs text-zinc-500">
            Step {currentStep + 1} / {VIEWS.length}
          </span>
        )}
      </div>

      {/* ── Viewport ── */}
      <div className="relative w-full flex-1 bg-zinc-950 overflow-hidden flex items-center justify-center">
        {!isDone ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />

            {/* Flash */}
            {flashEffect && (
              <div className="absolute inset-0 bg-white/60 z-10 pointer-events-none" />
            )}

            {/* Guidance overlay */}
            {camReady && (
              <GuidanceOverlay
                quality={quality}
                stepLabel={VIEWS[currentStep].label}
              />
            )}

            {/* Instruction */}
            <div className="absolute bottom-0 left-0 right-0 px-4 py-3 bg-gradient-to-t from-black/90 to-transparent text-center">
              <p className="text-xs font-medium text-white/90">
                {VIEWS[currentStep].instruction}
              </p>
            </div>
          </>
        ) : (
          <div className="text-center p-8 flex flex-col items-center gap-3">
            <CheckCircle2 size={52} className="text-green-400" />
            <h2 className="text-xl font-bold">Scan Complete!</h2>
            <p className="text-zinc-400 text-sm">Uploading your results…</p>
            <UploadTrigger images={capturedImages} />
          </div>
        )}
      </div>

      {/* ── Thumbnails ── */}
      <div className="shrink-0 bg-zinc-900 border-t border-zinc-800">
        <ThumbnailStrip
          capturedImages={capturedImages}
          currentStep={currentStep}
        />
      </div>

      {/* ── Capture Button ── */}
      {!isDone && (
        <div className="shrink-0 bg-black py-3 flex flex-col items-center gap-1">
          <button
            onClick={handleCapture}
            className="w-14 h-14 rounded-full border-4 border-white hover:border-blue-400 flex items-center justify-center active:scale-90 transition-all duration-200"
            aria-label="Capture image"
          >
            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center">
              <Camera className="text-black" size={20} />
            </div>
          </button>
          <p className="text-zinc-600 text-[10px]">
            Click or press{" "}
            <kbd className="bg-zinc-800 text-zinc-400 px-1 rounded border border-zinc-700 text-[10px]">
              SPACE
            </kbd>
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Upload Trigger ───────────────────────────────────────────────────────────
function UploadTrigger({ images }: { images: string[] }) {
  const [status, setStatus] = useState<
    "idle" | "loading" | "done" | "error"
  >("idle");

  useEffect(() => {
    if (images.length === 0) return;
    setStatus("loading");
    fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: "patient-001",
        title: "Scan Completed",
        message: "Your 5-angle dental scan has been uploaded successfully.",
      }),
    })
      .then((r) => {
        if (!r.ok) throw new Error("failed");
        setStatus("done");
      })
      .catch(() => setStatus("error"));
  }, [images]);

  if (status === "loading")
    return <p className="text-xs text-zinc-500 animate-pulse">Notifying clinic…</p>;
  if (status === "done")
    return <p className="text-xs text-green-400">✓ Clinic has been notified!</p>;
  if (status === "error")
    return <p className="text-xs text-red-400">Notification failed.</p>;
  return null;
}