import { Chip } from "@heroui/react";
import { cn } from "@/lib/utils";
import { CUSTOMER_TZ_META, type Slot } from "@/lib/scheduler";

export function SlotButton({
  slot,
  selected,
  recommended,
  loggedCount,
  blocked,
  singleLocked,
  onSelect,
}: {
  slot: Slot;
  selected: boolean;
  recommended: boolean;
  loggedCount: number;
  blocked: boolean;
  singleLocked: boolean;
  onSelect: () => void;
}) {
  const short = CUSTOMER_TZ_META[slot.customerTz].short;
  const unavailable = !slot.isDualValid || blocked || singleLocked;

  if (unavailable) {
    const reason = !slot.isDualValid
      ? slot.filterReason
      : blocked
        ? "Blocked — select to inspect or unblock"
        : "Single-entry mode — already logged";
    return (
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={cn(
          "press hatch rounded-lg border border-dashed bg-secondary/50 p-3 text-left opacity-80 transition-opacity hover:opacity-100",
          selected && "border-accent opacity-100 ring-2 ring-accent/30",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="num text-sm font-semibold text-muted">
            {slot.customerTimeStr} {short}
          </span>
          <Chip size="sm" variant="secondary" color={!slot.isDualValid ? "danger" : "warning"}>
            {!slot.isDualValid ? "Filtered" : blocked ? "Blocked" : `${loggedCount} logged`}
          </Chip>
        </div>
        <div className="num mt-1.5 font-mono text-[11px] text-muted">
          ET {slot.easternTimeStr} · PKT {slot.pakistanTimeStr}
        </div>
        <div className="mt-1 text-[11px] leading-snug text-muted">{reason}</div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "press relative overflow-hidden rounded-lg border bg-card p-3 text-left hover:border-accent/50 hover:bg-accent/[0.03]",
        recommended && "border-accent/30",
        selected && "border-accent bg-accent/[0.06] ring-2 ring-accent/30 hover:bg-accent/[0.06]",
      )}
    >
      {recommended ? <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-accent" /> : null}
      <div className="flex items-center justify-between gap-2">
        <span className="num text-sm font-semibold">
          {slot.customerTimeStr} {short}
        </span>
        <div className="flex items-center gap-1">
          {loggedCount > 0 ? (
            <Chip size="sm" variant="secondary" color="success">
              {loggedCount} logged
            </Chip>
          ) : null}
          {recommended ? (
            <Chip size="sm" variant="primary" color="accent">
              Best half
            </Chip>
          ) : (
            <Chip size="sm" variant="tertiary">
              {slot.half === "first" ? "1st half" : "2nd half"}
            </Chip>
          )}
        </div>
      </div>
      <div className="num mt-1.5 font-mono text-[11px] text-muted">
        ET <span className="font-medium text-foreground">{slot.easternTimeStr}</span> · PKT{" "}
        <span className="font-medium text-foreground">{slot.pakistanTimeStr}</span>
      </div>
      <div className="mt-0.5 text-[11px] text-muted">{slot.customerDateStr}</div>
    </button>
  );
}
