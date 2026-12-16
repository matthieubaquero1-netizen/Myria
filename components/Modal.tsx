"use client";

import { useEffect, useState } from "react";

export default function Modal({
  buttonLabel,
  title,
  id,
  children,
}: {
  buttonLabel: string;
  title: string;
  id?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  // Permet d'ouvrir la modale depuis un lien externe (#ajouter), pour garder
  // compatibles les raccourcis existants (ex. menu "Création rapide").
  useEffect(() => {
    if (!id) return;
    if (window.location.hash === `#${id}`) setOpen(true);
  }, [id]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        id={id}
        onClick={() => setOpen(true)}
        className="bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition inline-flex items-center gap-1.5"
      >
        <span className="text-base leading-none">+</span> {buttonLabel}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div className="absolute inset-0 bg-ink/50 backdrop-blur-sm" />
          <div
            className="relative glass-card rounded-2xl p-6 w-full max-w-2xl max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            onSubmit={() => setOpen(false)}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold text-ink">{title}</h2>
              <button
                onClick={() => setOpen(false)}
                className="h-7 w-7 rounded-full flex items-center justify-center text-ink/50 hover:text-ink hover:bg-ink/10 transition text-lg leading-none"
                title="Fermer"
              >
                ✕
              </button>
            </div>
            {children}
          </div>
        </div>
      )}
    </>
  );
}
