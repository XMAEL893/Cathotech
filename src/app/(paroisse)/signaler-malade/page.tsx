import Link from "next/link";
import { exigerConnexion } from "@/lib/auth";
import { signalerMalade } from "@/app/actions/malades";

export const metadata = { title: "Signaler un malade" };
export const dynamic = "force-dynamic";

export default async function SignalerMalade({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  await exigerConnexion("/signaler-malade");
  const sp = await searchParams;
  if (sp.ok) {
    return (
      <main className="page page-etroite">
        <h1>Merci</h1>
        <p className="alerte alerte-ok">Le secrétariat et les prêtres ont reçu votre signalement. Une visite sera organisée.</p>
        <Link href="/" className="btn">Retour à l&apos;accueil</Link>
      </main>
    );
  }
  return (
    <main className="page page-etroite">
      <h1>Signaler un malade</h1>
      <p className="muted">Une personne malade ou âgée souhaite la visite d&apos;un prêtre, la communion ou l&apos;onction des malades ?</p>
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}
      <form action={signalerMalade} className="formulaire carte">
        <div className="form-ligne">
          <label className="champ">Nom<input name="nom" required /></label>
          <label className="champ">Prénoms<input name="prenoms" required /></label>
        </div>
        <label className="champ">Téléphone de la personne ou de sa famille<input name="telephone" type="tel" /></label>
        <label className="champ">Où la trouver (quartier, repère)<input name="quartier" required /></label>
        <label className="champ">Lieu<select name="lieu" defaultValue="À domicile"><option>À domicile</option><option>À l&apos;hôpital</option><option>Maison de retraite</option></select></label>
        <label className="champ">Ce qu&apos;il faut savoir<textarea name="situation" rows={3} placeholder="Ex. : souhaite se confesser et communier" /></label>
        <button className="btn" type="submit">Envoyer au secrétariat</button>
      </form>
    </main>
  );
}
