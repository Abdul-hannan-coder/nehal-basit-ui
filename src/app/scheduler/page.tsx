import type { Metadata } from "next";
import { SchedulerWorkspace } from "@/components/scheduler/workspace";

export const metadata: Metadata = { title: "Scheduler · SDR Console" };

export default function SchedulerPage() {
  return <SchedulerWorkspace />;
}
