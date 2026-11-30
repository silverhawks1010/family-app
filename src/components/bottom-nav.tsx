"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/repas", label: "Repas", icon: "🍽️" },
  { href: "/planning", label: "Planning", icon: "📅" },
  { href: "/courses", label: "Courses", icon: "🛒" },
  { href: "/famille", label: "Famille", icon: "👨‍👩‍👧‍👦" },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {ITEMS.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`flex flex-col items-center gap-0.5 py-2 text-xs ${active ? "font-semibold text-brand" : "text-muted"}`}
              >
                <span className={`text-xl ${active ? "" : "grayscale opacity-70"}`}>{item.icon}</span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
