"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS = {
  calendar: <path d="M7 2v3M17 2v3M3.5 9h17M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 19 20.5H5A1.5 1.5 0 0 1 3.5 19V6A1.5 1.5 0 0 1 5 4.5Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  send: <path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z" />,
  chart: <path d="M5 20V10M12 20V4M19 20v-7" />,
  gear: <path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm7.4-3.5-.1-1.2 1.7-1.3-1.7-3-2 .8a7 7 0 0 0-1-.6L16 4h-3.4l-.4 2.2c-.4.2-.7.4-1 .6l-2-.8-1.7 3 1.7 1.3-.1 1.2.1 1.2-1.7 1.3 1.7 3 2-.8c.3.2.6.4 1 .6l.4 2.2H16l.3-2.2c.4-.2.7-.4 1-.6l2 .8 1.7-3-1.7-1.3.1-1.2Z" />,
};

const ITEMS = [
  { href: "/", label: "ปฏิทิน", icon: "calendar" },
  { href: "/jobs/new", label: "+ งาน", icon: "plus", accent: true },
  { href: "/wesafe", label: "WeSafe", icon: "send" },
  { href: "/month", label: "สรุปเดือน", icon: "chart" },
  { href: "/admin", label: "ผู้ดูแล", icon: "gear" },
] as const;

export function BottomNav() {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <nav
      aria-label="เมนูหลัก"
      className="no-print fixed inset-x-0 bottom-0 z-10 bg-white border-t border-[var(--line)] pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto max-w-5xl grid grid-cols-5 gap-1 px-2 py-1.5">
        {ITEMS.map((it) => {
          const on = active(it.href);
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[52px] rounded-xl px-1 text-sm font-semibold ${
                  "accent" in it && it.accent
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : on
                      ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                      : "text-[var(--muted)]"
                }`}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {ICONS[it.icon]}
                </svg>
                <span>{it.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
