"use client";

import type { ReactNode } from "react";
import { Toggle } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";

/** A pressable option: outlined when off, filled with the accent when on. */
export function Choice({
  pressed,
  onPressedChange,
  children,
  className,
}: {
  pressed: boolean;
  onPressedChange: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Toggle
      pressed={pressed}
      onPressedChange={onPressedChange}
      className={cn(
        "press h-8 rounded-lg border border-input bg-card px-3 text-[13px] font-medium",
        "data-[pressed]:border-accent/60 data-[pressed]:bg-accent/10 data-[pressed]:font-semibold data-[pressed]:text-accent data-[pressed]:hover:bg-accent/15",
        className,
      )}
    >
      {children}
    </Toggle>
  );
}
