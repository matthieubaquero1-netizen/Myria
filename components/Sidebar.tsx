"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { POLES, poleForPath, polesForRole } from "@/lib/nav-structure";

export default function Sidebar({ role, isOwner }: { role?: string; isOwner?: boolean }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("myria_sidebar_collapsed");
    if (saved === "1") setCollapsed(true);
  }, []);

  // Ferme le tiroir mobile à chaque changement de page.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  function toggle() {
    setCollapsed((c) => {
      window.localStorage.setItem("myria_sidebar_collapsed", !c ? "1" : "0");
      return !c;
    });
  }

  const poles = polesForRole(role);
  const activePole = poleForPath(pathname);
  const singlePole = poles.length === 1;

  return (
    <>
      {/* Bouton hamburger — visible uniquement sur mobile/tablette (<768px) */}
      <button
        onClick={() => setMobileOpen((o) => !o)}
        className="md:hidden fixed top-3 left-3 z-50 glass-pill h-10 w-10 rounded-lg flex items-center justify-center text-white"
        style={{ background: "rgba(18,18,20,0.85)" }}
        aria-label="Ouvrir le menu"
      >
        <span className="text-lg leading-none">{mobileOpen ? "✕" : "☰"}</span>
      </button>

      {/* Backdrop mobile */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`glass-sidebar shrink-0 h-screen flex flex-col transition-all duration-200 z-50
          fixed inset-y-0 left-0 md:sticky md:top-0
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0
          ${collapsed ? "md:w-[72px]" : "md:w-64"} w-64`}
      >
      <div className="flex items-center gap-2 px-4 h-16 shrink-0">
        <img src="/icon-mark.png" alt="" className="h-6 w-auto shrink-0" />
        {!collapsed && <span className="text-lg font-bold text-white truncate">Myria</span>}
      </div>

      {/* Sélecteur de pôle */}
      {!singlePole && (
        <div className={`px-3 mb-2 ${collapsed ? "space-y-1" : "flex flex-col gap-1"}`}>
          {poles.map((p) => {
            const active = p.key === activePole.key;
            return (
              <Link
                key={p.key}
                href={p.homeHref}
                title={p.label}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active ? "bg-amber-500 text-white" : "text-cream/70 hover:text-white hover:bg-white/8"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-current shrink-0" />
                {!collapsed && <span className="truncate">{p.label}</span>}
              </Link>
            );
          })}
        </div>
      )}

      <div className="h-px bg-white/10 mx-3 mb-2" />

      <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-4">
        {activePole.sections.map((section) => (
          <div key={section.label}>
            {!collapsed && (
              <p className="px-3 text-[0.68rem] font-semibold uppercase tracking-wider text-white/40 mb-1">
                {section.label}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items
                .filter((item) => !item.adminOnly || role === "admin" || !role)
                .map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={item.label}
                      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${
                        active
                          ? "bg-white/14 text-white border border-white/20"
                          : "text-cream/65 hover:text-white hover:bg-white/8 border border-transparent"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                          active ? "bg-emerald-400" : "bg-white/25"
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      {isOwner && (
        <Link
          href="/dashboard/admin/demandes-rdv"
          title="Demandes de rendez-vous (vendeur Myria)"
          className={`mx-3 mb-2 rounded-lg py-2 text-xs text-amber-300 hover:text-amber-200 transition flex items-center gap-2 ${
            collapsed ? "justify-center" : "px-3"
          }`}
        >
          <span>☎️</span>
          {!collapsed && <span className="truncate">Demandes de RDV</span>}
        </Link>
      )}

      <button
        onClick={toggle}
        className="mx-3 mb-3 glass-pill rounded-lg py-2 text-xs text-white/70 hover:text-white transition"
        title={collapsed ? "Déployer" : "Réduire"}
      >
        {collapsed ? "»" : "« Réduire"}
      </button>
      </aside>
    </>
  );
}
