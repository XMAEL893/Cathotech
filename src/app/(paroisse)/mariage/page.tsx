import Link from "next/link";
import { db, getParametres } from "@/lib/db";
import { utilisateurCourant } from "@/lib/auth";
import { demanderMariage } from "@/app/actions/mariages";
import { CLASSE_STATUT_MARIAGE, LIBELLE_STATUT_MARIAGE } from "@/lib/dossiers";
import { dateLongue } from "@/lib/format";

export const metadata = { title: "Préparer son mariage" };
export const dynamic = "force-dynamic";

export default async function Mariage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const u = await utilisateurCourant();
  const [p, dossiers] = await Promise.all([
    getParametres(),
    u ? db.dossierMariage.findMany({ where: { utilisateurId: u.id, statut: { not: "ANNULE" } }, orderBy: { creeLe: "desc" } }) : [],
  ]);
  const ouvert = dossiers.some((d) => d.statut !== "CELEBRE");
  return (
    <main className="page page-etroite">
      <h1>Préparer son mariage</h1>
      <p className="muted">Ouvrez votre dossier au moins <strong>6 mois</strong> avant la date souhaitée. Vous suivez ici les pièces à fournir et les étapes de la préparation.</p>
      {sp.ok && <p className="alerte alerte-ok" role="status">{sp.ok}</p>}
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}

      {dossiers.map((d) => (
        <section className="carte pile" key={d.id}>
          <div className="rangee" style={{ justifyContent: "space-between" }}>
            <h2 style={{ margin: 0 }}>{d.prenomsEpoux} &amp; {d.prenomsEpouse}</h2>
            <span className={CLASSE_STATUT_MARIAGE[d.statut]}>{LIBELLE_STATUT_MARIAGE[d.statut]}</span>
          </div>
          <span className="muted petit">
            Dossier {d.reference}
            {d.dateSouhaitee ? ` · ${d.statut === "DEMANDE" ? "date souhaitée" : "mariage"} le ${dateLongue(d.dateSouhaitee)}${d.heure ? ` à ${d.heure}` : ""}` : ""}
            {d.lieu ? ` · ${d.lieu}` : ""}{d.celebrant ? ` · célébrant : ${d.celebrant}` : ""}
          </span>
          {d.statut !== "CELEBRE" && (
            <div className="grille" style={{ gap: 12 }}>
              <div>
                <h3 style={{ margin: "6px 0" }}>Pièces à fournir</h3>
                {p.piecesMariage.map((x) => (
                  <div className="ligne" key={x} style={{ minHeight: 0, padding: "6px 0" }}>
                    <span className="petit">{x}</span>
                    {d.piecesRecues.includes(x) ? <span className="pill pill-ok">Reçue</span> : <span className="pill pill-attente">À apporter</span>}
                  </div>
                ))}
              </div>
              <div>
                <h3 style={{ margin: "6px 0" }}>Étapes</h3>
                {p.etapesMariage.map((x) => (
                  <div className="ligne" key={x} style={{ minHeight: 0, padding: "6px 0" }}>
                    <span className="petit">{x}</span>
                    {d.etapesFaites.includes(x) ? <span className="pill pill-ok">Fait</span> : <span className="pill pill-neutre">À venir</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
          {d.statut === "CELEBRE" && <p style={{ margin: 0 }}>Félicitations ! Votre mariage est inscrit au registre de la paroisse. Vous pouvez demander un <Link href="/extraits">extrait d&apos;acte de mariage</Link>.</p>}
        </section>
      ))}

      {u ? (
        !ouvert && (
          <section className="carte">
            <h2>Ouvrir un dossier de mariage</h2>
            <form action={demanderMariage} className="formulaire">
              <strong>Le fiancé</strong>
              <div className="form-ligne">
                <label className="champ">Nom<input name="nomEpoux" required /></label>
                <label className="champ">Prénoms<input name="prenomsEpoux" required /></label>
              </div>
              <label className="champ">Téléphone<input name="telEpoux" type="tel" /></label>
              <strong>La fiancée</strong>
              <div className="form-ligne">
                <label className="champ">Nom<input name="nomEpouse" required /></label>
                <label className="champ">Prénoms<input name="prenomsEpouse" required /></label>
              </div>
              <label className="champ">Téléphone<input name="telEpouse" type="tel" /></label>
              <label className="champ">Date souhaitée (facultatif)<input type="date" name="dateSouhaitee" /></label>
              <label className="champ">Message au prêtre (facultatif)<textarea name="message" rows={3} placeholder="Ex. : mariage coutumier déjà fait, l'un de nous n'est pas encore confirmé…" /></label>
              <button className="btn" type="submit">Envoyer la demande</button>
            </form>
          </section>
        )
      ) : (
        <section className="carte pile">
          <p style={{ margin: 0 }}>Connectez-vous pour ouvrir votre dossier et suivre son avancement.</p>
          <Link href="/connexion?retour=/mariage" className="btn" style={{ alignSelf: "flex-start" }}>Se connecter</Link>
        </section>
      )}
    </main>
  );
}
