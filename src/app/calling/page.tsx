import type { Metadata } from "next";
import { CallingWorkspace } from "@/components/calling/workspace";

export const metadata: Metadata = { title: "Calling · SDR Console" };

export default function CallingPage() {
  return <CallingWorkspace />;
}
