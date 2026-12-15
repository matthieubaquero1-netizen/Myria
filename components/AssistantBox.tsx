"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Route = { keywords: string[]; href: string; label: string };

type Props = {
  routes: Route[];
  suggestions: { text: string; href: string }[];
};

export default function AssistantBox({ routes, suggestions }: Props) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [notFound, setNotFound] = useState<string | null>(null);

  function go(href: string) {
    setNotFound(null);
    setValue("");
    router.push(href);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = value.trim().toLowerCase();
    if (!q) return;

    let best: Route | null = null;
    let bestScore = 0;
    for (const r of routes) {
      for (const kw of r.keywords) {
        if (q.includes(kw) && kw.length > bestScore) {
          best = r;
          bestScore = kw.length;
        }
      }
    }

    if (best) {
      go(best.href);
    } else {
      setNotFound(q);
    }
  }

  return (
    <div className="glass-card rounded-3xl p-6">
      <div className="flex items-start gap-3 mb-4">
        <span className="h-9 w-9 rounded-full bg-amber-500 text-forest-900 flex items-center justify-center text-sm font-bold shrink-0">
          M
        </span>
        <div>
          <h2 className="text-sm font-semibold text-white">Assistant de navigation</h2>
          <p className="text-xs text-white/50">
            Tape ce que tu cherches, je t'y emmène directement. (L'assistant conversationnel complet arrive avec le
            module Votre IA — bientôt disponible.)
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 mb-4">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Que puis-je faire pour vous ?"
          className="flex-1 rounded-xl px-4 py-2.5 text-sm bg-white/90 text-ink placeholder:text-ink/40 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-xl px-4 py-2.5 text-sm font-medium bg-amber-500 text-forest-900 hover:bg-amber-400 transition"
        >
          →
        </button>
      </form>

      {notFound && (
        <p className="text-xs text-amber-300 mb-3">
          Je n'ai pas trouvé de page pour « {notFound} ». Essayez un mot-clé plus précis, ou un des raccourcis
          ci-dessous.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button
            key={s.text}
            type="button"
            onClick={() => go(s.href)}
            className="glass-pill px-3 py-1.5 text-xs text-white/85 hover:text-white transition"
          >
            {s.text}
          </button>
        ))}
      </div>
    </div>
  );
}
