# SDR Console

Next.js 16 rebuild of two single-file HTML tools:

| Route | Replaces | What it does |
| --- | --- | --- |
| `/calling` | `reference/prospect_calling_response_ui (3).html` | 3-step calling workflow: filter the sheet → prospect card → live/voicemail script with editable variables |
| `/scheduler` | `reference/2_day_dual_window_appointment_scheduler.html` | 15-minute slots that must fall inside both the customer window and the PKT window |

```bash
pnpm install
pnpm dev     # http://localhost:3000
pnpm build
```

## Stack

- **shadcn/ui** (Base UI flavour) — structure and form primitives: `Table`, `Select`, `Input`, `Textarea`, `Toggle`/`ToggleGroup`, `Badge`, `ScrollArea`, `Tooltip`, `Sonner`.
- **HeroUI v3** — interactive accents: `Button`, `Tabs`, `Chip`, `Switch`, `Alert`, `Kbd`.
- Both read one palette defined in `src/app/globals.css`. HeroUI and shadcn disagree on what `--muted` and `--accent` mean, so shadcn components use `bg-secondary` for tinted surfaces (see the comment at the top of that file).

## Layout

```
src/lib/calling/      pure logic ported from the HTML (time zones, schedule, CSV parsing) + sheet1.json / class-scripts.json
src/lib/scheduler.ts  pure slot generation + dual-window evaluation
src/components/calling/    use-calling.ts (all state) + filters / prospect / script panels
src/components/scheduler/  workspace + slot button
```

Logic was checked against the original HTML by running both on identical inputs
(every record × every PKT day/30-min step; all four zones × four dates incl. DST) with zero differences.
