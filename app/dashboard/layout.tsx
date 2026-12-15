import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { defaultPathFor } from "@/lib/rbac";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role === "commercial_transaction") redirect(defaultPathFor(session));

  return (
    <AppShell fullName={session.fullName} role={session.role}>
      {children}
    </AppShell>
  );
}
