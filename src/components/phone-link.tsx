"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const GHL_DASHBOARD_URL = "https://app.gohighlevel.com/v2/location/ssZVv531NPrafIfHlyKX/dashboard";

/** Click to copy the number, ready to paste into the GHL dialer. */
export function PhoneLink({ phone, className, showIcon = true }: { phone: string; className?: string; showIcon?: boolean }) {
  const [copied, setCopied] = useState(false);
  if (!phone || phone === "—") return <span className="text-muted">—</span>;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(true);
      toast.success(`Copied ${phone}`);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.warning("Couldn't copy. Select the number and copy it manually.");
    }
  };

  const Icon = copied ? Check : Copy;
  return (
    <button
      type="button"
      onClick={copy}
      title="Copy number"
      aria-label={`Copy ${phone}`}
      className={cn(
        "press num inline-flex cursor-pointer items-center gap-2 rounded-md font-mono text-accent hover:underline underline-offset-4",
        className,
      )}
    >
      {phone}
      {showIcon ? <Icon className="size-3.5 shrink-0" /> : null}
    </button>
  );
}
