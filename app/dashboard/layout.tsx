import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { isMyriaOwner } from "@/lib/rbac";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <AppShell fullName={session.fullName} role={session.role} isOwner={isMyriaOwner(session)}>
      {children}
    </AppShell>
  );
}
