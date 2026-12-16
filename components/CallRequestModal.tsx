"use client";

import { useState } from "react";
import { createCallRequest } from "@/lib/actions";

export default function CallRequestModal({
  defaultName,
  defaultEmail,
  trigger,
}: {
  defaultName: string;
  defaultEmail: string;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(formData: FormData) {
    setPending(true);
    try {
      await createCallRequest(formData);
      setSent(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <span onClick={() => setOpen(true)}>{trigger}</span>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          onClick={() => setOpen(false)}
        >
          <div className="glass-card rounded-2xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            {sent ? (
              <div className="text-center py-6">
                <p className="text-2xl mb-2">✅</p>
                <h3 className="text-ink font-semibold mb-1">Demande envoyée</h3>
                <p className="text-sm text-ink/60">On revient vers vous rapidement pour caler le créneau.</p>
                <button onClick={() => setOpen(false)} className="mt-5 text-sm text-forest-700 font-medium">
                  Fermer
                </button>
              </div>
            ) : (
              <form action={onSubmit} className="space-y-4">
                <h3 className="text-ink font-semibold">Réserver un appel de 30 minutes</h3>
                <p className="text-xs text-ink/55 -mt-2">
                  On configure votre compte ensemble et on voit comment passer en version complète.
                </p>
                <div>
                  <label className="text-xs font-medium text-ink/70 block mb-1">Nom</label>
                  <input name="fullName" defaultValue={defaultName} required className="w-full rounded-xl px-3 py-2 text-sm bg-white/90" />
                </div>
                <div>
                  <label className="text-xs font-medium text-ink/70 block mb-1">Email</label>
                  <input name="email" type="email" defaultValue={defaultEmail} required className="w-full rounded-xl px-3 py-2 text-sm bg-white/90" />
                </div>
                <div>
                  <label className="text-xs font-medium text-ink/70 block mb-1">Téléphone</label>
                  <input name="phone" className="w-full rounded-xl px-3 py-2 text-sm bg-white/90" />
                </div>
                <div>
                  <label className="text-xs font-medium text-ink/70 block mb-1">Vos disponibilités</label>
                  <input
                    name="availability"
                    placeholder="ex. demain après-midi, jeudi matin…"
                    className="w-full rounded-xl px-3 py-2 text-sm bg-white/90"
                  />
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={pending}
                    className="bg-forest-700 text-white rounded-xl px-5 py-2.5 text-sm font-medium disabled:opacity-60"
                  >
                    {pending ? "Envoi…" : "Envoyer la demande"}
                  </button>
                  <button type="button" onClick={() => setOpen(false)} className="text-sm text-ink/55">
                    Annuler
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
