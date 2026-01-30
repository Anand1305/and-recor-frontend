const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000";

/**
 * Upload a recorded audio blob
 */
export async function uploadRecording(blob: Blob) {
  const formData = new FormData();
  formData.append("file", blob, "recording.webm");

  const response = await fetch(`${API_BASE_URL}/recordings`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) { 
    const text = await response.text();
    throw new Error(`Upload failed: ${text}`);
  }

  /**
   * Expected response:
   * {
   *   id: "A4ugByeP",
   *   share_url: "https://frontend-domain.com/recordings/A4ugByeP"
   * }
   */
  return response.json() as Promise<{
    id: string;
    share_url: string;
  }>;
}

export async function getRecording(id: string) {
  const response = await fetch(`${API_BASE_URL}/recordings/${id}`);

  if (!response.ok) {
    throw new Error("Recording not found");
  }

  return response.json() as Promise<{
    id: string;
    audio_url: string;
    created_at: string;
  }>;
}

