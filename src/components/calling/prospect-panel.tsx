"use client";

import { useState } from "react";
import { Alert, Button, Chip, Kbd } from "@heroui/react";
import { ArrowLeft, ArrowRight, ExternalLink, ScrollText } from "lucide-react";
import { GHL_DASHBOARD_URL, PhoneLink } from "@/components/phone-link";
import { Input } from "@/components/ui/input";
import { asHref, Dot, KV, Panel } from "@/components/kit";
import type { Prospect } from "@/lib/calling/types";
import type { Calling } from "./use-calling";

function LinkValue({ value }: { value: string }) {
  const href = asHref(value);
  if (!href) return <span className="text-muted">{value}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex max-w-full items-center gap-1.5 text-accent underline-offset-4 hover:underline"
    >
      <span className="truncate">{value.replace(/^https?:\/\//i, "")}</span>
      <ExternalLink className="size-3 shrink-0" />
    </a>
  );
}

function LinkOrLabel({ value, label }: { value: string; label: string }) {
  const href = asHref(value);
  if (!href) return <span className="text-muted">{value || "—"}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex items-center gap-1.5 text-accent underline-offset-4 hover:underline"
    >
      {label}
      <ExternalLink className="size-3 shrink-0" />
    </a>
  );
}

function EmailValue({ value }: { value: string }) {
  if (!value) return <span className="text-muted">—</span>;
  return (
    <a href={`mailto:${value}`} className="break-all text-accent underline-offset-4 hover:underline">
      {value}
    </a>
  );
}

/** Sheet headers already shown on the card; anything else lands in "Other sheet fields". */
const SHOWN_HEADERS = new Set(
  [
    "opportunity name", "primary phone", "class", "website link", "website traffic", "traffic data source", "bounce rate",
    "pipeline", "stage", "gmb reviews", "gmb link (main office)", "primary treatment", "crm / emr / booking platform",
    "city", "state", "postal code", "time zone", "founder / owner name", "founder / owner title", "decision maker name",
    "decision maker role", "dm / owner direct email", "primary email", "offer available", "offer details",
    "meta ads library link", "google ads link", "ready-to-use dm cold call opener", "best medspa in neighborhood",
    "best medspa in city", "refrence #", "neighbourhood", "neighborhood", "branch count",
  ],
);

function NumberedList({ items, empty }: { items: string[]; empty: string }) {
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ol className="divide-y rounded-lg border">
      {items.map((item, i) => (
        <li key={`${item}-${i}`} className="flex items-baseline gap-3 px-3 py-2.5">
          <span className="num font-mono text-[11px] text-muted">{String(i + 1).padStart(2, "0")}</span>
          <span className="text-sm leading-snug font-medium">{item}</span>
        </li>
      ))}
    </ol>
  );
}

function hoodTag(rec: Prospect, custom: boolean): { text: string; color: "success" | "warning" | "default" } {
  if (custom) return { text: "Asked / set", color: "success" };
  if (rec.neighborhood.trim()) return { text: "In sheet", color: "default" };
  return { text: "Ask on call", color: "warning" };
}

export function ProspectPanel({ c }: { c: Calling }) {
  const [lookup, setLookup] = useState("");
  const rec = c.active;
  const pendingRec = c.pendingOutsideRef ? c.records.find((r) => r.ref === c.pendingOutsideRef) : null;

  const toolbar = (
    <Panel className="flex flex-wrap items-center justify-between gap-3 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onPress={() => c.navigate(-1)} aria-label="Previous prospect">
          <ArrowLeft className="size-3.5" /> Previous
        </Button>
        <Button size="sm" variant="primary" onPress={() => c.navigate(1)} aria-label="Next prospect">
          Next <ArrowRight className="size-3.5" />
        </Button>
        <span className="num ml-1 text-[13px] font-medium text-muted">
          {c.outsideRef ? `Out of filter · ${rec?.ref}` : rec ? `Record ${c.safeIndex + 1} of ${c.filtered.length}` : "Record 0 of 0"}
        </span>
        <span className="ml-1 hidden items-center gap-1 text-xs text-muted md:inline-flex">
          <Kbd>
            <Kbd.Content>←</Kbd.Content>
          </Kbd>
          <Kbd>
            <Kbd.Content>→</Kbd.Content>
          </Kbd>
          to move
        </span>
      </div>

      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          c.lookupRef(lookup);
        }}
      >
        <label htmlFor="ref-lookup" className="label-mono">
          Ref#
        </label>
        <Input
          id="ref-lookup"
          value={lookup}
          onChange={(e) => setLookup(e.target.value)}
          placeholder="A001"
          className="h-8 w-24 bg-card font-mono text-[13px] uppercase"
          autoComplete="off"
        />
        <Button size="sm" variant="secondary" type="submit">
          Go
        </Button>
        <Button size="sm" variant="primary" onPress={() => c.setTab("script")} isDisabled={!rec}>
          <ScrollText className="size-3.5" /> Open script
        </Button>
      </form>
    </Panel>
  );

  const banner = pendingRec ? (
    <Alert status="warning">
      <Alert.Content>
        <Alert.Title>Ref# is outside the current filters</Alert.Title>
        <Alert.Description>
          {pendingRec.ref} — {pendingRec.businessName} · {pendingRec.className} · {pendingRec.timeZone} doesn&apos;t match the filters on
          the Filters tab.
        </Alert.Description>
        <div className="mt-2 flex gap-2">
          <Button size="sm" variant="primary" onPress={c.inspectOutside}>
            Inspect anyway
          </Button>
          <Button size="sm" variant="tertiary" onPress={() => c.setPendingOutsideRef(null)}>
            Dismiss
          </Button>
        </div>
      </Alert.Content>
    </Alert>
  ) : null;

  if (!rec) {
    return (
      <div className="space-y-4">
        {toolbar}
        {banner}
        <Panel className="grid place-items-center gap-3 px-6 py-16 text-center">
          <h2 className="text-base font-semibold">No prospects match the current filters</h2>
          <p className="max-w-[44ch] text-sm text-muted">Loosen a filter, or look up a specific Ref# above.</p>
          <Button variant="primary" size="sm" onPress={() => c.setTab("filters")}>
            ← Back to filters
          </Button>
        </Panel>
      </div>
    );
  }

  const sched = c.evals.get(rec.ref);
  const custom = rec.ref in c.hoods;
  const tag = hoodTag(rec, custom);
  const meta = c.classMeta[rec.className];

  return (
    <div className="space-y-4">
      {toolbar}
      {banner}

      <div className="grid items-start gap-4 xl:grid-cols-12">
        {/* ------------------------------------------------------------ main sheet */}
        <Panel className="divide-y overflow-hidden xl:col-span-9">
          {/* identity */}
          <div className="space-y-5 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip size="sm" variant="secondary" color="accent">
                    <span className="font-mono">{rec.ref}</span>
                  </Chip>
                  <Chip size="sm" variant="secondary">
                    {rec.className}
                  </Chip>
                  {rec.stage !== "—" ? (
                    <Chip size="sm" variant="tertiary">
                      Stage · {rec.stage}
                    </Chip>
                  ) : null}
                  {rec.pipeline ? (
                    <Chip size="sm" variant="tertiary">
                      Pipeline · {rec.pipeline}
                    </Chip>
                  ) : null}
                </div>
                <h2 className="text-balance text-2xl leading-tight font-semibold tracking-[-0.02em]">{rec.businessName}</h2>
                {rec.opportunityName && rec.opportunityName !== rec.businessName ? (
                  <p className="text-[13px] text-muted">Opportunity · {rec.opportunityName}</p>
                ) : null}
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-3">
              <KV label="Decision maker" valueClassName="text-base font-semibold">
                {rec.decisionMaker}
              </KV>
              <KV label="Decision maker role">{rec.designation}</KV>
              <KV label="Founder / owner">
                <div>{rec.founder}</div>
                {rec.founderTitle ? <div className="mt-0.5 text-xs font-normal text-muted">{rec.founderTitle}</div> : null}
              </KV>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <KV label="DM / owner direct email">
                <EmailValue value={rec.dmEmail} />
              </KV>
              <KV label="Primary email">
                <EmailValue value={rec.primaryEmail} />
              </KV>
            </div>
          </div>

          {/* cold call opener */}
          {rec.coldCallOpener ? (
            <div className="space-y-2 p-5">
              <div className="label-mono">Ready-to-use DM cold call opener</div>
              <blockquote className="rounded-lg border-l-2 border-accent bg-secondary/50 px-4 py-3 text-sm leading-relaxed">
                {rec.coldCallOpener}
              </blockquote>
            </div>
          ) : null}

          {/* location */}
          <div className="grid gap-5 p-5 md:grid-cols-3">
            <KV label="City & neighborhood">
              <div>
                {[rec.city !== "—" ? rec.city : "", rec.state, rec.postalCode].filter(Boolean).join(", ") || "—"}
                <span className="text-muted"> · {rec.neighborhood.trim() || "—"}</span>
              </div>
              <div className="mt-0.5 text-xs font-normal text-muted">Time zone · {rec.timeZone}</div>
            </KV>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="hood" className="label-mono">
                  Neighborhood
                </label>
                <Chip size="sm" variant="tertiary" color={tag.color}>
                  {tag.text}
                </Chip>
              </div>
              <Input
                id="hood"
                key={rec.ref}
                value={rec.neighborhood}
                onChange={(e) => c.setNeighborhood(e.target.value)}
                placeholder={`Ask neighborhood in ${rec.city !== "—" ? rec.city : "this city"}…`}
                className="h-9 bg-card"
                autoComplete="off"
              />
            </div>

            <div className="grid gap-4">
              <KV label="Best MedSpa in neighborhood">{rec.bestArea}</KV>
              <KV label="Best MedSpa in city">{rec.bestInCity}</KV>
              {rec.bestTraffic ? <KV label="Best web traffic">{rec.bestTraffic}</KV> : null}
            </div>
          </div>

          {/* links */}
          <div className="grid gap-5 p-5 md:grid-cols-2">
            <KV label="Website">
              <LinkValue value={rec.website} />
            </KV>
            <KV label="GMB link">
              <LinkOrLabel value={rec.gmbLink} label="Open Google Business profile" />
            </KV>
          </div>

          {/* ad libraries */}
          <div className="grid gap-3 p-5 md:grid-cols-2">
            {[
              { label: "Google Ad Library", href: rec.googleAdsLink, fromSheet: rec.googleAdsFromSheet, cta: "Open Google Ad Library" },
              { label: "Facebook Ad Library", href: rec.metaAdsLink, fromSheet: rec.metaAdsFromSheet, cta: "Open Facebook Ad Library" },
            ].map((ad) => (
              <div key={ad.label} className="flex flex-col justify-between gap-3 rounded-xl border bg-secondary/50 p-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="label-mono">{ad.label}</div>
                    <Chip size="sm" variant="tertiary" color={ad.fromSheet ? "success" : "warning"}>
                      {ad.fromSheet ? "Sheet link" : "Search fallback"}
                    </Chip>
                  </div>
                  <p className="truncate text-xs text-muted" title={ad.href}>
                    {ad.href.replace(/^https?:\/\//i, "")}
                  </p>
                </div>
                <a
                  href={ad.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="press inline-flex w-fit items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent/85"
                >
                  {ad.cta}
                  <ExternalLink className="size-3" />
                </a>
              </div>
            ))}
          </div>

          {/* metrics */}
          <dl className="grid grid-cols-3 divide-x">
            {[
              ["Website traffic", rec.trafficDisplay],
              ["GMB reviews", rec.gmbReviews],
              ["Bounce rate", rec.bounceRate],
            ].map(([label, value]) => (
              <div key={label} className="space-y-1.5 p-5">
                <dt className="label-mono">{label}</dt>
                <dd className="num text-2xl font-semibold tracking-[-0.02em]">{value}</dd>
                {label === "Website traffic" && rec.trafficSource ? (
                  <dd className="text-xs text-muted">{rec.trafficSource}</dd>
                ) : null}
              </div>
            ))}
          </dl>

          {/* offers + treatments */}
          <div className="grid gap-6 p-5 lg:grid-cols-2">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="label-mono">Offers</div>
                {rec.offerAvailable ? (
                  <Chip size="sm" variant="tertiary" color={/^y/i.test(rec.offerAvailable) ? "success" : "default"}>
                    Available: {rec.offerAvailable}
                  </Chip>
                ) : null}
              </div>
              <NumberedList items={rec.offersList} empty="No offer details listed." />
            </div>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="label-mono">Treatments</div>
                <span className="num text-xs text-muted">{rec.treatmentsList.length} items</span>
              </div>
              <NumberedList items={rec.treatmentsList} empty="No treatments listed." />
            </div>
          </div>

          <div className="p-5">
            <KV label="CRM / EMR / Booking platform">{rec.crm}</KV>
          </div>

          {/* any sheet column not shown above */}
          {(() => {
            const extra = Object.entries(rec.raw).filter(([k, v]) => k && v && !SHOWN_HEADERS.has(k.toLowerCase()));
            if (!extra.length) return null;
            return (
              <div className="space-y-3 p-5">
                <div className="label-mono">Other sheet fields</div>
                <div className="grid gap-5 md:grid-cols-2">
                  {extra.map(([k, v]) => (
                    <KV key={k} label={k}>
                      {asHref(v) ? <LinkValue value={v} /> : v}
                    </KV>
                  ))}
                </div>
              </div>
            );
          })()}
        </Panel>

        {/* ------------------------------------------------------------ aside */}
        <aside className="grid gap-4 sm:grid-cols-2 xl:sticky xl:top-28 xl:col-span-3 xl:grid-cols-1">
          <Panel className="space-y-1.5 p-4">
            <div className="label-mono">Primary phone</div>
            <PhoneLink phone={rec.phone} className="text-base font-semibold" />
            {rec.phone !== "—" ? (
              <p className="text-xs text-muted">
                Click to copy ·{" "}
                <a href={GHL_DASHBOARD_URL} target="_blank" rel="noreferrer noopener" className="text-accent hover:underline">
                  Open GHL
                </a>
              </p>
            ) : null}
          </Panel>

          <Panel className="space-y-1.5 p-4">
            <div className="label-mono">Class</div>
            <div className="text-xl font-semibold tracking-[-0.02em]">{rec.className}</div>
            <p className="text-[13px] leading-snug text-muted">{meta.summary}</p>
          </Panel>

          <Panel className="space-y-1.5 p-4">
            <div className="label-mono">Branch count</div>
            <div className="num text-xl font-semibold tracking-[-0.02em]">{rec.branchCount}</div>
          </Panel>

          <Panel className="space-y-2 p-4">
            <div className="label-mono">PKT check</div>
            {sched ? (
              <p className="flex items-start gap-2 text-[13px] leading-snug">
                <Dot tone={sched.dayMatch && sched.timeMatch ? "success" : sched.dayMatch ? "warning" : "neutral"} className="mt-1" />
                <span>{sched.reason}</span>
              </p>
            ) : (
              <span className="block h-4 w-32 animate-pulse rounded bg-secondary" />
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
