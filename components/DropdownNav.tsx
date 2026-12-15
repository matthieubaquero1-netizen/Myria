"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export type NavItem = { href: string; label: string };
export type NavGroup = { label: string; href?: string; items?: NavItem[] };

function Group({ group }: { group: NavGroup }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const allHrefs = group.href ? [group.href] : (group.items || []).map((i) => i.href);
  const active = allHrefs.some((h) => pathname === h);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  // Groupe à lien unique : pas de menu déroulant
  if (group.href && !group.items) {
    return (
      <Link
        href={group.href}
        className={`px-4 py-1.5 rounded-full text-sm font-medium transition whitespace-nowrap ${
          active ? "bg-forest-500 text-white" : "text-cream/80 hover:bg-white/10 hover:text-white"
        }`}
      >
        {group.label}
      </Link>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={`px-4 py-1.5 rounded-full text-sm font-medium transition whitespace-nowrap flex items-center gap-1 ${
          active ? "bg-forest-500 text-white" : "text-cream/80 hover:bg-white/10 hover:text-white"
        }`}
      >
        {group.label}
        <span className={`text-[10px] transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
      </button>
      {open && (
        <div className="glass-card absolute top-full left-0 mt-2 min-w-[180px] rounded-2xl p-1.5 z-50">
          {(group.items || []).map((item) => {
            const itemActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`block px-3 py-2 rounded-xl text-sm transition ${
                  itemActive ? "bg-forest-500 text-white" : "text-cream/85 hover:bg-white/15 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function DropdownNav({ groups }: { groups: NavGroup[] }) {
  return (
    <nav className="glass-card rounded-full px-1.5 py-1.5 flex flex-wrap items-center gap-1">
      {groups.map((g) => (
        <Group key={g.label} group={g} />
      ))}
    </nav>
  );
}
