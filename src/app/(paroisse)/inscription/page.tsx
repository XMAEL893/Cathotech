import { Croix } from "@/components/Icones";
import Link from "next/link";
import { db } from "@/lib/db";
import { sInscrire } from "@/app/actions/auth";
import { FormAuth } from "@/components/FormAuth";

export const metadata = { title: "Créer un compte" };
export const dynamic = "force-dynamic";

export default async function Inscription({ searchParams }: { searchParams: Promise<{ retour?: string }> }) {
  const { retour = "/" } = await searchParams;
  const cebs = await db.ceb.findMany({ where: { actif: true }, orderBy: { nom: "asc" } });
  return (
    <main className="page page-etroite">
      <div className="auth-tete">
        <span className="embleme"><Croix taille={30} /></span>
        <h1>Créer un compte</h1>
        <p className="muted">Gratuit. Il suffit de votre numéro de téléphone.</p>
      </div>
      <section className="carte">
        <FormAuth action={sInscrire} bouton="Créer mon compte">
          <input type="hidden" name="retour" value={retour} />
          <label className="champ">Nom
            <input name="nom" autoComplete="family-name" required />
          </label>
          <label className="champ">Prénoms
            <input name="prenoms" autoComplete="given-name" required />
          </label>
          <label className="champ">Numéro de téléphone
            <input name="telephone" type="tel" autoComplete="tel" placeholder="07 00 00 00 00" required />
          </label>
          <label className="champ">Ma CEB
            <select name="cebId" defaultValue="">
              <option value="">Je ne sais pas / aucune</option>
              {cebs.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
          </label>
          <label className="champ">Mot de passe (6 caractères minimum)
            <input name="motDePasse" type="password" autoComplete="new-password" minLength={6} required />
          </label>
        </FormAuth>
      </section>
      <p>Déjà inscrit ? <Link href={`/connexion?retour=${encodeURIComponent(retour)}`}>Se connecter</Link></p>
    </main>
  );
}
