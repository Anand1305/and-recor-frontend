import { Header } from "@/components/header";
import { Recorder } from "@/components/recorder";

export default function Home() {
  return (
    <>
      <Header />
      <main className="flex items-center justify-center min-h-[80vh]">
        <Recorder />
      </main>
    </>
  );
}
