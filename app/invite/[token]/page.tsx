import { acceptInviteAction } from "@/lib/actions";
import { queryOne } from "@/lib/db";
import Link from "next/link";
import { roleLabel } from "@/lib/rbac";

export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const sp = await searchParams;

  const invite = await queryOne<any>(
    "SELECT full_name, role, status FROM users WHERE invite_token = $1",
    [token]
  );

  async function action(formData: FormData) {
    "use server";
    try {
      await acceptInviteAction(formData);
    } catch (e: any) {
      if (e?.digest?.startsWith("NEXT_REDIRECT")) throw e;
      const t = String(formData.get("token") || "");
      const { redirect } = await import("next/navigation");
      redirect(`/invite/${t}?error=${encodeURIComponent(e.message)}`);
    }
  }

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Link href="/" className="block text-center mb-8">
          <img src="/logo.png" alt="Myria" className="h-8 w-auto mx-auto" />
        </Link>
        <div className="bg-white rounded-2xl shadow-sm border border-forest-100 p-8">
          {!invite || invite.status !== "invite" ? (
            <>
              <h1 className="text-xl font-semibold text-ink mb-1">Lien invalide</h1>
              <p className="text-sm text-ink/60">
                Ce lien d'invitation est invalide ou a déjà été utilisé. Demande un nouveau lien à ton agence.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-xl font-semibold text-ink mb-1">Bienvenue, {invite.full_name}</h1>
              <p className="text-sm text-ink/60 mb-6">
                Profil {roleLabel(invite.role)}. Choisis un mot de passe pour activer ton accès.
              </p>

              {sp.error && (
                <div className="mb-4 text-sm text-amber-600 bg-amber-100 rounded-lg px-3 py-2">{sp.error}</div>
              )}

              <form action={action} className="space-y-4">
                <input type="hidden" name="token" value={token} />
                <div>
                  <label className="text-sm font-medium text-ink/80">Mot de passe</label>
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={6}
                    className="mt-1 w-full rounded-lg border border-forest-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-300"
                  />
                </div>
                <button className="w-full rounded-lg bg-forest-700 text-white text-sm font-medium py-2.5 hover:bg-forest-800 transition">
                  Activer mon compte
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
