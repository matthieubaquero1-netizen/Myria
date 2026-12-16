"use client";

import { usePathname } from "next/navigation";
import { labelForPath } from "@/lib/nav-structure";

export default function Breadcrumb() {
  const pathname = usePathname();
  const label = labelForPath(pathname);

  return (
    <div className="hidden md:flex items-center gap-1.5 text-sm shrink-0 min-w-0 pr-2">
      <span className="text-ink/45 truncate">Espace agence</span>
      <span className="text-ink/25">/</span>
      <span className="text-ink font-medium truncate max-w-[12rem]">{label}</span>
    </div>
  );
}
