"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarClock, LogOut, PhoneCall } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/calling", label: "Calling", icon: PhoneCall },
  { href: "/scheduler", label: "Scheduler", icon: CalendarClock },
] as const;

export function AppHeader() {
  const pathname = usePathname();
  if (pathname === "/login") return null;

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-12 max-w-[1440px] items-center gap-6 px-4 sm:px-6">
        <Link href="/calling" className="flex items-center gap-3" aria-label="Ads That Converts SDR Console">
          <Image src="/brand/logo.png" alt="Ads That Converts" width={1271} height={457} priority className="h-7 w-auto" />
          <span className="hidden border-l pl-3 text-[13px] font-semibold tracking-tight text-muted sm:inline">SDR Console</span>
        </Link>

        <nav aria-label="Primary" className="flex h-full items-stretch gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-1.5 px-3 text-[13px] font-medium transition-colors duration-150",
                  active ? "text-foreground" : "text-muted hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
                {label}
                <span
                  className={cn(
                    "absolute inset-x-3 -bottom-px h-0.5 origin-left rounded-full bg-accent transition-transform duration-200 ease-[var(--ease-out)]",
                    active ? "scale-x-100" : "scale-x-0",
                  )}
                />
              </Link>
            );
          })}
        </nav>

        <form action="/auth/signout" method="post" className="ml-auto">
          <button
            type="submit"
            className="flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-foreground"
          >
            <LogOut className="size-3.5" />
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}
