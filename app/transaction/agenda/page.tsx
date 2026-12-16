import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import AgendaView from "@/components/AgendaView";

export default async function AgendaPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <AgendaView agencyId={session.agencyId} userId={session.userId} isAdmin={session.role === "admin"} />;
}
