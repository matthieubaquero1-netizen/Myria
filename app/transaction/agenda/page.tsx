import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import AgendaView from "@/components/AgendaView";

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  const sp = await searchParams;
  const view = (sp.view === "day" || sp.view === "month" ? sp.view : "week") as "day" | "week" | "month";
  return (
    <AgendaView
      agencyId={session.agencyId}
      userId={session.userId}
      isAdmin={session.role === "admin"}
      basePath="/transaction/agenda"
      view={view}
      dateParam={sp.date}
    />
  );
}
