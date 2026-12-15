import { signupAction } from "@/lib/actions";
import Link from "next/link";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  async function action(formData: FormData) {
    "use server";
    try {
      await signupAction(formData);
    } catch (e: any) {
      if (e?.digest?.startsWith("NEXT_REDIRECT")) throw e;
      const { redirect } = await import("next/navigation");
      redirect(`/signup?error=${encodeURIComponent(e.message)}`);
    }
  }

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Link href="/" className="block text-center mb-8">
          <img src="/logo.png" alt="Myria" className="h-8 w-auto mx-auto" />
        </Link>
        <div className="bg-white rounded-2xl shadow-sm border border-forest-100 p-8">
          <h1 className="text-xl font-semibold text-ink mb-1">Créer votre agence</h1>
          <p className="text-sm text-ink/60 mb-6">
            Gratuit, sans carte bancaire, biens illimités pendant l'essai.
          </p>

          {params.error && (
            <div className="mb-4 text-sm text-amber-600 bg-amber-100 rounded-lg px-3 py-2">
              {params.error}
            </div>
          )}

          <form action={action} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-ink/80">Nom de l'agence</label>
              <input
                name="agencyName"
                required
                className="mt-1 w-full rounded-lg border border-forest-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-300"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-ink/80">Votre nom</label>
              <input
                name="fullName"
                required
                className="mt-1 w-full rounded-lg border border-forest-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-300"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-ink/80">Email</label>
              <input
                name="email"
                type="email"
                required
                className="mt-1 w-full rounded-lg border border-forest-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-300"
              />
            </div>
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
            <button
              type="submit"
              className="w-full bg-forest-700 text-white rounded-lg py-2.5 text-sm font-medium hover:bg-forest-900 transition"
            >
              Créer mon compte
            </button>
          </form>

          <p className="text-sm text-ink/60 mt-6 text-center">
            Déjà un compte ?{" "}
            <Link href="/login" className="text-forest-700 font-medium">
              Se connecter
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
