"use client";

import type { ReactNode } from "react";
import { Switch } from "@heroui/react";

/** HeroUI Switch composed the way it needs to be: the input lives in Switch.Content. */
export function AppSwitch({
  isSelected,
  onChange,
  label,
  ariaLabel,
  className,
}: {
  isSelected: boolean;
  onChange: (value: boolean) => void;
  label?: ReactNode;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <Switch isSelected={isSelected} onChange={onChange} className={className}>
      <Switch.Content>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        {/* the input sits inside this <label>, so its text is the accessible name */}
        {label ?? <span className="sr-only">{ariaLabel}</span>}
      </Switch.Content>
    </Switch>
  );
}
