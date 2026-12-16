"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import {
  uploadPropertyPhoto,
  deletePropertyPhoto,
  setCoverPhoto,
  reorderPropertyPhotos,
  updatePropertyPhotoCategory,
} from "@/lib/photo-actions";

type Photo = {
  id: number;
  url: string;
  category: string;
  is_cover: boolean;
  position: number;
};

const CATEGORIES: { value: string; label: string }[] = [
  { value: "exterieur", label: "Extérieur" },
  { value: "interieur", label: "Intérieur" },
  { value: "cuisine", label: "Cuisine" },
  { value: "salon", label: "Salon" },
  { value: "chambre", label: "Chambre" },
  { value: "salle_de_bain", label: "Salle de bain" },
  { value: "terrasse_jardin", label: "Terrasse / jardin" },
  { value: "facade", label: "Façade de l'immeuble" },
  { value: "plan", label: "Plan" },
  { value: "document", label: "Document" },
  { value: "autre", label: "Autre" },
];

const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.value, c.label]));

function UploadZone({ propertyId }: { propertyId: number }) {
  const [state, formAction, pending] = useActionState(
    async (_prev: { error?: string } | null, formData: FormData) => {
      const res = await uploadPropertyPhoto(formData);
      return res ?? null;
    },
    null
  );
  const [category, setCategory] = useState("interieur");
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [, startTransition] = useTransition();

  function submitFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.set("property_id", String(propertyId));
      fd.set("category", category);
      fd.set("file", file);
      startTransition(() => formAction(fd));
    }
  }

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          submitFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition ${
          dragOver ? "border-forest-500 bg-forest-50" : "border-forest-200 hover:border-forest-400"
        }`}
      >
        <p className="text-sm text-ink/70">
          <span className="font-medium text-forest-700">Glisser-déposer</span> des photos ici, ou cliquer pour choisir des fichiers
        </p>
        <p className="text-xs text-ink/45 mt-1">JPEG, PNG, WebP ou AVIF — 8 Mo max par photo</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple
          className="hidden"
          onChange={(e) => submitFiles(e.target.files)}
        />
      </div>

      <div className="flex items-center gap-2 mt-3">
        <label className="text-xs text-ink/60">Catégorie des prochains envois :</label>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-forest-100 px-2 py-1 text-xs"
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        {pending && <span className="text-xs text-forest-700 animate-pulse">Envoi en cours…</span>}
      </div>

      {state?.error && <p className="text-xs text-amber-600 mt-2">{state.error}</p>}
      <form ref={formRef} className="hidden" />
    </div>
  );
}

export default function PropertyPhotoManager({ propertyId, photos }: { propertyId: number; photos: Photo[] }) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const [localOrder, setLocalOrder] = useState<Photo[]>(photos);
  const orderRef = useRef(photos.map((p) => p.id).join(","));

  // Resynchronise si le serveur renvoie une nouvelle liste (upload/suppression) et qu'on n'est pas en train de glisser.
  if (photos.map((p) => p.id).join(",") !== orderRef.current && dragId === null) {
    orderRef.current = photos.map((p) => p.id).join(",");
    if (localOrder !== photos) setLocalOrder(photos);
  }

  async function commitOrder(next: Photo[]) {
    setLocalOrder(next);
    const fd = new FormData();
    fd.set("property_id", String(propertyId));
    fd.set("ordered_ids", next.map((p) => p.id).join(","));
    await reorderPropertyPhotos(fd);
    orderRef.current = next.map((p) => p.id).join(",");
  }

  return (
    <div>
      <UploadZone propertyId={propertyId} />

      {localOrder.length === 0 ? (
        <p className="text-sm text-ink/50 mt-4">Aucune photo pour l'instant — ce bien affichera un visuel neutre tant qu'aucune n'est ajoutée.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mt-4">
          {localOrder.map((photo, i) => (
            <div
              key={photo.id}
              draggable
              onDragStart={() => setDragId(photo.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragId === null || dragId === photo.id) return;
                const from = localOrder.findIndex((p) => p.id === dragId);
                const to = localOrder.findIndex((p) => p.id === photo.id);
                const next = [...localOrder];
                const [moved] = next.splice(from, 1);
                next.splice(to, 0, moved);
                commitOrder(next);
                setDragId(null);
              }}
              onDragEnd={() => setDragId(null)}
              className="relative group rounded-xl overflow-hidden glass-card-light cursor-grab active:cursor-grabbing"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt=""
                onClick={() => setLightboxIndex(i)}
                className="w-full aspect-square object-cover cursor-zoom-in"
                loading="lazy"
              />
              {photo.is_cover && (
                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-forest-700 text-white text-[0.65rem] font-medium">
                  Couverture
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-ink/60 backdrop-blur-sm px-2 py-1.5 opacity-0 group-hover:opacity-100 transition flex items-center justify-between gap-1">
                <select
                  defaultValue={photo.category}
                  onChange={async (e) => {
                    const fd = new FormData();
                    fd.set("id", String(photo.id));
                    fd.set("category", e.target.value);
                    await updatePropertyPhotoCategory(fd);
                  }}
                  className="text-[0.65rem] bg-transparent text-white border border-white/30 rounded px-1 py-0.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value} className="text-ink">{c.label}</option>
                  ))}
                </select>
                <div className="flex gap-1">
                  {!photo.is_cover && (
                    <button
                      title="Définir comme couverture"
                      onClick={async () => {
                        const fd = new FormData();
                        fd.set("id", String(photo.id));
                        await setCoverPhoto(fd);
                      }}
                      className="text-white text-xs hover:scale-110 transition"
                    >
                      ⭐
                    </button>
                  )}
                  <button
                    title="Supprimer"
                    onClick={async () => {
                      const fd = new FormData();
                      fd.set("id", String(photo.id));
                      await deletePropertyPhoto(fd);
                    }}
                    className="text-white text-xs hover:scale-110 transition"
                  >
                    🗑️
                  </button>
                </div>
              </div>
              <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-ink/60 text-white text-[0.6rem]">
                {CATEGORY_LABEL[photo.category] || photo.category}
              </span>
            </div>
          ))}
        </div>
      )}

      {lightboxIndex !== null && localOrder[lightboxIndex] && (
        <Lightbox
          photos={localOrder}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
        />
      )}
    </div>
  );
}

function Lightbox({
  photos,
  index,
  onClose,
  onNavigate,
}: {
  photos: Photo[];
  index: number;
  onClose: () => void;
  onNavigate: (i: number) => void;
}) {
  const [zoomed, setZoomed] = useState(false);
  const photo = photos[index];

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center"
      onClick={onClose}
    >
      <button onClick={onClose} className="absolute top-4 right-4 text-white text-2xl leading-none" title="Fermer">✕</button>
      {index > 0 && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setZoomed(false);
            onNavigate(index - 1);
          }}
          className="absolute left-4 text-white text-3xl leading-none"
          title="Précédente"
        >
          ‹
        </button>
      )}
      {index < photos.length - 1 && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setZoomed(false);
            onNavigate(index + 1);
          }}
          className="absolute right-4 text-white text-3xl leading-none"
          title="Suivante"
        >
          ›
        </button>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo.url}
        alt=""
        onClick={(e) => {
          e.stopPropagation();
          setZoomed((z) => !z);
        }}
        className={`transition cursor-zoom-in ${zoomed ? "max-w-none w-[150%] cursor-zoom-out" : "max-w-[90vw] max-h-[88vh] object-contain"}`}
      />
      <span className="absolute bottom-4 text-white/70 text-xs">{index + 1} / {photos.length}</span>
    </div>
  );
}
