import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Hairline surface. The whole system uses this one container instead of a different tinted card per section. */
export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("rounded-xl border bg-card", className)}>{children}</section>;
}

export function PanelHead({
  label,
  title,
  description,
  actions,
  className,
}: {
  label?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 pt-4 sm:px-5", className)}>
      <div className="min-w-0 space-y-1.5">
        {label ? <div className="label-mono">{label}</div> : null}
        <h2 className="text-[15px] leading-tight font-semibold tracking-[-0.01em]">{title}</h2>
        {description ? <p className="max-w-[65ch] text-[13px] leading-snug text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** Mono caption over a value: the "title block cell" from the dimensional-drawing skill. */
export function KV({
  label,
  children,
  className,
  valueClassName,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  valueClassName?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <div className="label-mono">{label}</div>
      <div className={cn("text-sm leading-snug font-medium break-words", valueClassName)}>{children}</div>
    </div>
  );
}

export type Tone = "success" | "warning" | "danger" | "neutral" | "accent";

const DOT: Record<Tone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  accent: "bg-accent",
  neutral: "border border-muted/60 bg-transparent",
};

export function Dot({ tone = "neutral", className }: { tone?: Tone; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", DOT[tone], className)} />;
}

export function asHref(value: string): string | null {
  const v = value.trim();
  if (!v || v === "—") return null;
  if (/^https?:\/\//i.test(v)) return v;
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v)) return `https://${v}`;
  return null;
}
