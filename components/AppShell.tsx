import Sidebar from "@/components/Sidebar";
import GlobalSearch from "@/components/GlobalSearch";
import QuickCreate from "@/components/QuickCreate";
import { logoutAction } from "@/lib/actions";

export default function AppShell({
  fullName,
  role,
  children,
}: {
  fullName: string;
  role?: string;
  children: React.ReactNode;
}) {
  const initials = fullName
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen app-gradient-bg flex">
      <Sidebar role={role} />
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="flex items-center justify-between gap-3 px-6 h-16 shrink-0">
          <GlobalSearch />
          <div className="flex items-center gap-3 shrink-0">
            <QuickCreate role={role} />
            <div className="glass-card rounded-full pl-1.5 pr-4 py-1.5 flex items-center gap-2 shrink-0">
            <span className="h-8 w-8 rounded-full bg-amber-500 text-white text-xs font-semibold flex items-center justify-center">
              {initials || "MB"}
            </span>
            <span className="text-sm text-white/90 hidden sm:inline truncate max-w-[9rem]">{fullName}</span>
              <form action={logoutAction}>
                <button className="text-xs text-white/70 hover:text-white transition ml-1" title="Déconnexion">
                  ⏻
                </button>
              </form>
            </div>
          </div>
        </header>
        <main className="px-6 pb-10 flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
