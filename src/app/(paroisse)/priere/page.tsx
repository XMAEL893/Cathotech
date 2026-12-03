import { db } from "@/lib/db";
import { utilisateurCourant } from "@/lib/auth";
import { deposerIntention } from "@/app/actions/priere";
import { dateCourte } from "@/lib/format";
import Link from "next/link";

export const metadata = { title: "Intentions de prière" };
export const dynamic = "force-dynamic";

export default async function Priere({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const u = await utilisateurCourant();
  const mur = await db.intentionPriere.findMany({ where: { publique: true, validee: true }, orderBy: { creeLe: "desc" }, take: 30 });
  return (
    <main className="page page-etroite">
      <h1>Intentions de prière</h1>
      <p className="muted">Confiez une intention : les prêtres et la communauté la portent dans la prière. C&apos;est gratuit. Pour faire célébrer une messe, utilisez « Demander une messe ».</p>
      {sp.ok && <p className="alerte alerte-ok" role="status">{sp.ok}</p>}
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}
      {u ? (
        <form action={deposerIntention} className="formulaire carte">
          <label className="champ">Mon intention<textarea name="texte" rows={4} maxLength={600} placeholder="Ex. : pour la guérison de ma mère…" required /></label>
          <label className="champ">Prénom affiché<input name="prenom" defaultValue={u.prenoms.split(" ")[0]} /></label>
          <label className="choix"><input type="checkbox" name="publique" /><span>Partager sur le mur de prière de la communauté</span><span /></label>
          <p className="muted petit">Sinon, seuls les prêtres la liront.</p>
          <button className="btn" type="submit">Confier mon intention</button>
        </form>
      ) : (
        <Link className="btn" href="/connexion?retour=/priere">Se connecter pour confier une intention</Link>
      )}
      <section className="carte">
        <h2>Mur de prière</h2>
        {mur.length === 0 && <p className="muted">Aucune intention partagée pour l&apos;instant.</p>}
        {mur.map((i) => (
          <div key={i.id} className="pile" style={{ borderTop: "1px solid var(--ligne)", paddingTop: 10 }}>
            <span style={{ whiteSpace: "pre-line" }}>{i.texte}</span>
            <span className="muted petit">{i.prenom} · {dateCourte(i.creeLe)}{i.prieeLe ? " · portée dans la prière" : ""}</span>
          </div>
        ))}
      </section>
    </main>
  );
}
