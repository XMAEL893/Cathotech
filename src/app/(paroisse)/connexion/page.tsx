import { Croix } from "@/components/Icones";
import Link from "next/link";
import { seConnecter } from "@/app/actions/auth";
import { FormAuth } from "@/components/FormAuth";

export const metadata = { title: "Connexion" };

export default async function Connexion({ searchParams }: { searchParams: Promise<{ retour?: string }> }) {
  const { retour = "/" } = await searchParams;
  return (
    <main className="page page-etroite">
      <div className="auth-tete">
        <span className="embleme"><Croix taille={30} /></span>
        <h1>Se connecter</h1>
        <p className="muted">Retrouvez vos demandes de messe, vos reçus et la vie de la paroisse.</p>
      </div>
      <section className="carte">
        <FormAuth action={seConnecter} bouton="Se connecter">
          <input type="hidden" name="retour" value={retour} />
          <label className="champ">Numéro de téléphone
            <input name="telephone" type="tel" inputMode="tel" autoComplete="username" placeholder="07 00 00 00 00" required />
          </label>
          <label className="champ">Mot de passe
            <input name="motDePasse" type="password" autoComplete="current-password" required />
          </label>
        </FormAuth>
      </section>
      <p><Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link></p>
      <p>Pas encore de compte ? <Link href={`/inscription?retour=${encodeURIComponent(retour)}`}>Créer un compte</Link></p>
    </main>
  );
}
