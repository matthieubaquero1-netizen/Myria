"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Hit = { href: string; label: string; subtitle: string; group: string; photo?: string | null };

export default function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
        setTimeout(() => inputRef.current?.focus(), 0);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) {
      setHits([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => {
          setHits(d.hits || []);
          setActive(0);
        })
        .catch(() => {});
    }, 180);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  function go(hit: Hit) {
    setOpen(false);
    setQ("");
    router.push(hit.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, hits.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && hits[active]) {
      go(hits[active]);
    }
  }

  return (
    <>
      <button
        onClick={() => {
          setOpen(true);
          setTimeout(() => inputRef.current?.focus(), 0);
        }}
        className="glass-pill rounded-full px-4 py-2.5 text-sm text-ink/65 hover:text-ink flex items-center gap-2 w-10 sm:w-full justify-center sm:justify-start"
      >
        <span>🔍</span>
        <span className="flex-1 text-left hidden sm:inline">Rechercher une page, un bien, un contact…</span>
        <span className="text-xs text-ink/40 border border-ink/15 rounded px-1.5 py-0.5 hidden sm:inline">⌘K</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-28 bg-black/40 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="glass-card rounded-xl w-full max-w-lg mx-4 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Rechercher un bien, un propriétaire, un locataire, un mandat, une tâche…"
              className="w-full bg-transparent px-4 py-3 text-sm text-ink placeholder:text-ink/40 border-b border-ink/12 outline-none"
            />
            <div className="max-h-80 overflow-y-auto">
              {q.trim().length >= 2 && hits.length === 0 && (
                <p className="px-4 py-6 text-sm text-ink/50 text-center">Aucun résultat pour « {q} ».</p>
              )}
              {hits.map((h, i) => (
                <button
                  key={`${h.group}-${h.label}-${i}`}
                  onClick={() => go(h)}
                  onMouseEnter={() => setActive(i)}
                  className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 text-sm transition ${
                    i === active ? "bg-ink/12" : ""
                  }`}
                >
                  <span className="min-w-0 flex items-center gap-2.5">
                    {h.group === "Biens" && (
                      <span className="h-8 w-8 shrink-0 rounded-md overflow-hidden bg-forest-50 flex items-center justify-center">
                        {h.photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={h.photo} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span className="text-forest-300 text-xs" aria-hidden>🏠</span>
                        )}
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block text-ink truncate">{h.label}</span>
                      <span className="block text-ink/50 text-xs truncate">{h.subtitle}</span>
                    </span>
                  </span>
                  <span className="text-[0.68rem] uppercase tracking-wide text-emerald-400 shrink-0">{h.group}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
