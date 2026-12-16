import Sidebar from "@/components/Sidebar";
import GlobalSearch from "@/components/GlobalSearch";
import QuickCreate from "@/components/QuickCreate";
import Breadcrumb from "@/components/Breadcrumb";
import NotificationBell from "@/components/NotificationBell";
import { logoutAction } from "@/lib/actions";

export default function AppShell({
  fullName,
  role,
  isOwner,
  children,
}: {
  fullName: string;
  role?: string;
  isOwner?: boolean;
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
      <Sidebar role={role} isOwner={isOwner} />
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="flex items-center gap-3 pl-16 pr-4 md:pl-6 md:pr-6 h-16 shrink-0">
          <Breadcrumb />
          <div className="flex-1 min-w-0 max-w-xl">
            <GlobalSearch />
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <QuickCreate role={role} />
            <NotificationBell />
            <div className="glass-card rounded-full pl-1.5 pr-4 py-1.5 flex items-center gap-2 shrink-0">
            <span className="h-8 w-8 rounded-full bg-amber-500 text-white text-xs font-semibold flex items-center justify-center">
              {initials || "MB"}
            </span>
            <span className="text-sm text-ink/90 hidden sm:inline truncate max-w-[9rem]">{fullName}</span>
              <form action={logoutAction}>
                <button className="text-xs text-ink/70 hover:text-ink transition ml-1" title="Déconnexion">
                  ⏻
                </button>
              </form>
            </div>
          </div>
        </header>
        <main className="px-4 md:px-6 pb-10 flex-1 min-w-0 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}
