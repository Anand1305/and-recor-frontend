"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { uploadRecording } from "@/lib/api/recordings";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {AudioPlayer} from "@/components/audio-player"



type RecorderState = "idle" | "recording" | "paused" | "stopped";

export function Recorder() {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const drawingRef = useRef(false);

  const analyserRef = useRef<AnalyserNode | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const [state, setState] = useState<RecorderState>("idle");
  const [audioURL, setAudioURL] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [uploaded, setUploaded] = useState(false);

  const [isUploading, setIsUploading] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);


  // ------------------ Timer ------------------

  function startTimer() {
    timerRef.current = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
  }

  function stopTimer() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function copyLink() {
    if (!shareUrl) return;

    navigator.clipboard.writeText(shareUrl);
    setCopied(true);

    setTimeout(() => setCopied(false), 2000);
  }

  function formatTime(sec: number) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }

  // ------------------ Waveform ------------------

  function drawWave() {
    const canvas:any = canvasRef.current;
    const analyser:any = analyserRef.current;
    if (!canvas || !analyser) return;

    const ctx = canvas.getContext("2d")!;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    drawingRef.current = true;

    function draw() {
      if (!drawingRef.current) return;

      analyser.getByteTimeDomainData(dataArray);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#22c55e";

      ctx.beginPath();
      const sliceWidth = canvas.width / bufferLength;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128;
        const y = (v * canvas.height) / 2;

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);

        x += sliceWidth;
      }

      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();

      requestAnimationFrame(draw);
    }

    draw();
  }


  // ------------------ Recording Logic ------------------

  async function startRecording() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;

    const recorder = new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;
    chunksRef.current = [];

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      stopTimer();
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });
      setAudioURL(URL.createObjectURL(blob));
      setState("stopped");
    };

    // Audio analyser
    const audioContext = new AudioContext();
    await audioContext.resume();
    audioContextRef.current = audioContext;
    const source = audioContext.createMediaStreamSource(stream);
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;

    source.connect(analyser);
    analyserRef.current = analyser;

    recorder.start();
    setSeconds(0);
    startTimer();
    setState("recording");

    // ensure analyser is active before drawing
    requestAnimationFrame(() => {
      drawWave();
    });
  }

  function pauseRecording() {
    mediaRecorderRef.current?.pause();
    drawingRef.current = false;
    stopTimer();
    setState("paused");
  }

  function resumeRecording() {
    mediaRecorderRef.current?.resume();
    startTimer();
    setState("recording");
    drawWave();
  }

  function stopRecording() {
    drawingRef.current = false;
    mediaRecorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    audioContextRef.current?.close();
  }

  // Cleanup
  useEffect(() => {
    return () => {
      stopTimer();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioContextRef.current?.close();
    };
  }, []);

  

  async function handleUpload() {
    if (!audioURL) return;

    try {
      setIsUploading(true);

      const res = await fetch(audioURL);
      const blob = await res.blob();

      const data = await uploadRecording(blob);

      const frontendShareUrl = `${window.location.origin}/recordings/${data.id}`;

      setShareUrl(frontendShareUrl);
      setUploaded(true);
      setIsModalOpen(true);
    } catch (err) {
      console.error(err);
      alert("Upload failed. Please try again.");
    } finally {
      setIsUploading(false);
    }
  }

  function resetRecording() {
    // Stop recorder if running
    if (mediaRecorderRef.current?.state !== "inactive") {
      mediaRecorderRef.current?.stop();
    }

    // Stop mic
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;

    // Stop waveform
    drawingRef.current = false;

    // Stop audio context
    audioContextRef.current?.close();
    audioContextRef.current = null;

    // Reset timers
    stopTimer();

    // Reset state
    setState("idle");
    setSeconds(0);
    setAudioURL(null);

    // Reset upload / share
    setIsUploading(false);
    setUploaded(false);
    setShareUrl(null);
    setCopied(false);
    setIsModalOpen(false);
  }



  // ------------------ UI ------------------

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-xl px-4 sm:px-6">
      {/* Timer */}
      <div className="font-mono text-4xl">{formatTime(seconds)}</div>

      {/* Waveform */}
      {state !== "idle" && (
        <canvas
          ref={canvasRef}
          // width={750}
          height={60}
          className="rounded-md bg-muted"
        />
      )}

      {/* Controls */}
      <div className="flex flex-wrap justify-center gap-3">
        {state === "idle" && (
          <Button
            size="lg"
            onClick={startRecording}
            className="bg-primary hover:bg-primary/90"
          >
            <span className="text-lg">🎙️ Record</span>
          </Button>
        )}

        {state === "recording" && (
          <>
            <Button variant="secondary" onClick={pauseRecording}>
              Pause
            </Button>
            <Button className="primary" onClick={stopRecording}>
              Stop
            </Button>
          </>
        )}

        {state === "paused" && (
          <>
            <Button onClick={resumeRecording}>Resume</Button>
            <Button variant="destructive" onClick={stopRecording}>
              Stop
            </Button>
          </>
        )}
      </div>

      {/* Playback Preview */}
      {audioURL && <AudioPlayer src={audioURL} />}

      {audioURL && (
        <Button
          className="w-full sm:w-1/2"
          onClick={handleUpload}
          disabled={isUploading || uploaded}
        >
          {uploaded
            ? "Uploaded ✓"
            : isUploading
              ? "Uploading..."
              : "Upload & Get Link"}
        </Button>
      )}

      {uploaded && (
        <p className="text-sm text-muted-foreground">Thanks for uploading 🎉</p>
      )}

      {shareUrl && (
        <div className="w-full space-y-2 border rounded-lg p-4">
          <p className="text-sm text-muted-foreground">Share this link</p>

          <div className="flex gap-2">
            <input
              value={shareUrl}
              readOnly
              className="flex-1 rounded-md border bg-muted px-3 py-2 text-sm font-mono"
            />
            <Button onClick={copyLink}>{copied ? "Copied ✓" : "Copy"}</Button>
          </div>
        </div>
      )}

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share your recording</DialogTitle>
          </DialogHeader>

          {shareUrl && (
            <div className="flex gap-2">
              <Input value={shareUrl} readOnly />
              <Button onClick={copyLink}>{copied ? "Copied ✓" : "Copy"}</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
      {audioURL && (
        <Button variant="outline" className="w-full" onClick={resetRecording}>
          Delete & Restart
        </Button>
      )}
    </div>
  );
}
