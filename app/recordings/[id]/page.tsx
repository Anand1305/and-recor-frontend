"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import { getRecording } from "@/lib/api/recordings";
import { AudioPlayer } from "@/components/audio-player";

type RecordingData = {
  id: string;
  audio_url: string;
  created_at: string;
};

export default function RecordingPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [data, setData] = useState<RecordingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    async function loadRecording() {
      try {
        const res = await getRecording(id);
        setData(res);
      } catch {
        setError("Recording not found or expired.");
      } finally {
        setLoading(false);
      }
    }

    loadRecording();
  }, [id]);

  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  return (
    <>
      <Header />

      <main className="flex items-center justify-center min-h-[80vh] px-4">
        {loading && <p className="text-muted-foreground">Loading recording…</p>}

        {!loading && error && (
          <div className="text-center space-y-4">
            <p className="text-destructive">{error}</p>
            <Link href="/">
              <Button>Record your own</Button>
            </Link>
          </div>
        )}

        {!loading && data && (
          <div className="w-full max-w-md space-y-6 text-center">
            <AudioPlayer src={data.audio_url} />

            <div className="flex justify-center gap-4">
              <a href={data.audio_url} download>
                <Button variant="secondary">Download</Button>
              </a>

              <Link href="/">
                <Button>Record your own</Button>
              </Link>
            </div>

            <h2 className="text-lg text-primary">
              Recorded on {formatDate(data.created_at)}
            </h2>
          </div>
        )}
      </main>
    </>
  );
}
