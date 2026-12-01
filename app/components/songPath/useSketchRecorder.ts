"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface Sketch {
  blob: Blob;
  url: string;
  durationSec: number;
}

const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"];

/**
 * A quick take from the device's own microphone: no interface, no levels,
 * just record and play it back. The Recorder page is where a proper take
 * gets made; this is for catching the idea.
 */
export function useSketchRecorder() {
  const [state, setState] = useState<"idle" | "recording" | "error">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [sketch, setSketch] = useState<Sketch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const startedAt = useRef(0);

  useEffect(() => {
    if (state !== "recording") return;
    const id = window.setInterval(() => setElapsed((performance.now() - startedAt.current) / 1000), 200);
    return () => window.clearInterval(id);
  }, [state]);

  useEffect(() => () => {
    rec.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  useEffect(() => {
    const url = sketch?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [sketch]);

  const start = useCallback(async () => {
    setError(null);
    try {
      // Voice-call processing off: it pumps and gates music.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const mimeType = TYPES.find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: r.mimeType || mimeType || "audio/webm" });
        setSketch({ blob, url: URL.createObjectURL(blob), durationSec: (performance.now() - startedAt.current) / 1000 });
        setState("idle");
      };
      rec.current = r;
      startedAt.current = performance.now();
      setElapsed(0);
      r.start();
      setState("recording");
    } catch {
      setError("The microphone could not be opened. Allow it in the browser and try again.");
      setState("error");
    }
  }, []);

  const stop = useCallback(() => {
    if (rec.current?.state === "recording") rec.current.stop();
  }, []);

  const discard = useCallback(() => setSketch(null), []);

  return { state, elapsed, sketch, error, start, stop, discard };
}
