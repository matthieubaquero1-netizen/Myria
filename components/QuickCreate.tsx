"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const ITEMS_ALL = [
  { href: "/dashboard/biens#ajouter", label: "Nouveau bien", icon: "🏠" },
  { href: "/dashboard/proprietaires#ajouter", label: "Nouveau propriétaire", icon: "🧑‍💼" },
  { href: "/dashboard/locataires#ajouter", label: "Nouveau locataire", icon: "🧍" },
  { href: "/dashboard/taches#ajouter", label: "Nouvelle tâche", icon: "✅" },
];

// Un seul pôle de création rapide désormais (gestion locative / location) ;
// le prop role est conservé pour compat d'appel (AppShell le passe toujours).
export default function QuickCreate({ role: _role }: { role?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const items = ITEMS_ALL;

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="h-9 w-9 rounded-lg bg-amber-500 text-white font-bold text-lg flex items-center justify-center hover:brightness-105 transition"
        title="Création rapide"
      >
        +
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-56 glass-card rounded-lg py-1.5 z-40">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-ink/80 hover:text-ink hover:bg-ink/10 transition"
            >
              <span className="text-[0.95rem] leading-none w-4 text-center shrink-0">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
