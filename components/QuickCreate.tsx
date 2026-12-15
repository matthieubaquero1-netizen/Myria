"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const ITEMS_ALL = [
  { href: "/dashboard/biens#ajouter", label: "Nouveau bien" },
  { href: "/dashboard/proprietaires#ajouter", label: "Nouveau propriétaire" },
  { href: "/dashboard/locataires#ajouter", label: "Nouveau locataire" },
  { href: "/dashboard/taches#ajouter", label: "Nouvelle tâche" },
  { href: "/transaction/mandats#ajouter", label: "Nouveau mandat" },
  { href: "/transaction/acheteurs#ajouter", label: "Nouvel acheteur" },
];

export default function QuickCreate({ role }: { role?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const items =
    role === "commercial_location"
      ? ITEMS_ALL.filter((i) => i.href.startsWith("/dashboard"))
      : role === "commercial_transaction"
      ? ITEMS_ALL.filter((i) => i.href.startsWith("/transaction"))
      : ITEMS_ALL;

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
        className="h-9 w-9 rounded-lg bg-amber-500 text-forest-900 font-bold text-lg flex items-center justify-center hover:brightness-105 transition"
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
              className="block px-3.5 py-2 text-sm text-white/80 hover:text-white hover:bg-white/10 transition"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
