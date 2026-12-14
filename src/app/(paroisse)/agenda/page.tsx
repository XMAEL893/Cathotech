import Link from "next/link";
import { db } from "@/lib/db";
import { COULEURS, jourLiturgique, LIBELLE_TEMPS, lienLectures, moisLiturgique } from "@/lib/liturgie";
import { heure, jourUtc, LIBELLE_CATEGORIE, MOIS } from "@/lib/format";
import { ChoixPeriode } from "@/components/ChoixPeriode";
import { occurrences, sansDoublon } from "@/lib/rencontres";

export const metadata = { title: "Agenda et calendrier liturgique" };
export const dynamic = "force-dynamic";

const JOURS_COURTS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

function Pastille({ couleur }: { couleur: keyof typeof COULEURS }) {
  return (
    <span
      title={`Couleur liturgique : ${COULEURS[couleur].libelle}`}
      style={{ width: 14, height: 14, borderRadius: 999, background: COULEURS[couleur].hex, border: "1px solid #b9b2a4", display: "inline-block", flex: "0 0 auto" }}
    />
  );
}

export default async function Agenda({ searchParams }: { searchParams: Promise<{ mois?: string; tout?: string }> }) {
  const sp = await searchParams;
  const aujourdhui = jourUtc();
  const [a, m] = /^\d{4}-\d{2}$/.test(sp.mois ?? "") ? sp.mois!.split("-").map(Number) : [aujourdhui.getUTCFullYear(), aujourdhui.getUTCMonth() + 1];
  const debut = new Date(Date.UTC(a, m - 1, 1));
  const fin = new Date(Date.UTC(a, m, 1));
  const voisin = (delta: number) => {
    const d = new Date(Date.UTC(a, m - 1 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  };
  const toutAfficher = sp.tout === "1";

  const [evenements, datees, rencontres] = await Promise.all([
    db.evenement.findMany({ where: { debut: { gte: debut, lt: fin } }, orderBy: { debut: "asc" } }),
    db.activiteMouvement.findMany({ where: { date: { gte: debut, lt: fin } }, include: { mouvement: true }, orderBy: { date: "asc" } }),
    db.rencontreMouvement.findMany({ where: { mouvement: { actif: true } }, include: { mouvement: true } }),
  ]);
  const activites = [...datees, ...sansDoublon(occurrences(rencontres, debut, fin), datees).map((o) => ({ ...o, id: o.cle }))].sort((x, y) => x.date.getTime() - y.date.getTime());
  const duJour = jourLiturgique(aujourdhui);
  const jours = moisLiturgique(a, m).map((j) => {
    const cle = j.date.getTime();
    const ev = evenements.filter((e) => Math.floor(e.debut.getTime() / 86400000) * 86400000 === cle);
    const act = activites.filter((x) => Math.floor(x.date.getTime() / 86400000) * 86400000 === cle);
    return { ...j, ev, act };
  });
  const visibles = toutAfficher ? jours : jours.filter((j) => j.rang !== "FERIE" || j.ev.length || j.act.length || j.date.getTime() === aujourdhui.getTime());

  return (
    <main className="page page-etroite">
      <h1>Agenda</h1>

      <section className="carte" style={{ borderTop: `6px solid ${COULEURS[duJour.couleur].hex}` }}>
        <span className="muted petit">Aujourd&apos;hui · {LIBELLE_TEMPS[duJour.temps]}</span>
        <h2 style={{ fontSize: 20 }}>{duJour.nom}</h2>
        <div className="rangee petit">
          <Pastille couleur={duJour.couleur} /> <span>Couleur : {COULEURS[duJour.couleur].libelle}</span>
          <span className="muted">· Année {duJour.anneeDominicale} (dimanches), année {duJour.anneeFeriale} (semaine)</span>
        </div>
        <a className="btn btn-second" href={lienLectures(aujourdhui)} target="_blank" rel="noopener noreferrer">Lire les lectures du jour (AELF)</a>
      </section>

      <div className="rangee" style={{ justifyContent: "space-between" }}>
        <Link className="btn btn-second btn-petit" href={`/agenda?mois=${voisin(-1)}`}>← {MOIS[(m + 10) % 12]}</Link>
        <ChoixPeriode mode="mois" valeur={`${a}-${String(m).padStart(2, "0")}`} motif={`/agenda?mois={a}-{mm}${toutAfficher ? "&tout=1" : ""}`} />
        <Link className="btn btn-second btn-petit" href={`/agenda?mois=${voisin(1)}`}>{MOIS[m % 12]} →</Link>
      </div>
      <div className="rangee petit">
        <Link href={`/agenda?mois=${a}-${String(m).padStart(2, "0")}${toutAfficher ? "" : "&tout=1"}`}>
          {toutAfficher ? "Afficher seulement les dimanches, fêtes et événements" : "Afficher tous les jours du mois"}
        </Link>
        <span className="muted">· </span>
        <Link href="/plannings">Plannings des CEB</Link>
      </div>

      <section className="carte" style={{ padding: "4px 16px" }}>
        {visibles.map((j) => {
          const estAujourdhui = j.date.getTime() === aujourdhui.getTime();
          const important = j.rang === "SOLENNITE" || j.rang === "FETE" || j.rang === "DIMANCHE";
          return (
            <div key={j.date.getTime()} className="ligne" style={{ alignItems: "flex-start", background: estAujourdhui ? "var(--bleu-clair)" : undefined, margin: estAujourdhui ? "0 -16px" : undefined, padding: estAujourdhui ? "10px 16px" : undefined }}>
              <div className="pile" style={{ width: 52, flex: "0 0 auto" }}>
                <span className="muted petit">{JOURS_COURTS[j.date.getUTCDay()]}</span>
                <strong style={{ fontSize: 20 }}>{j.date.getUTCDate()}</strong>
              </div>
              <div className="pile" style={{ flex: 1, gap: 6 }}>
                <div className="rangee" style={{ gap: 8, flexWrap: "nowrap", alignItems: "flex-start" }}>
                  <span style={{ marginTop: 4 }}><Pastille couleur={j.couleur} /></span>
                  <span style={{ fontWeight: important ? 600 : 400 }}>
                    {j.nom}
                    {j.rang === "SOLENNITE" && <span className="muted petit"> · solennité</span>}
                    {j.rang === "FETE" && <span className="muted petit"> · fête</span>}
                  </span>
                </div>
                {j.ev.map((e) => (
                  <div key={e.id} className="puce" style={{ alignSelf: "flex-start", flexWrap: "wrap" }}>
                    <strong>{heure(e.debut)}</strong> {e.titre}
                    <span className="muted">· {LIBELLE_CATEGORIE[e.categorie]}{e.lieu ? ` · ${e.lieu}` : ""}</span>
                  </div>
                ))}
                {j.act.map((x) => (
                  <div key={x.id} className="puce" style={{ alignSelf: "flex-start", flexWrap: "wrap", background: "#eeebe4" }}>
                    <strong>{heure(x.date)}</strong> {x.mouvement.nom} : {x.titre}
                    {x.lieu && <span className="muted">· {x.lieu}</span>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </section>
      <p className="muted petit">Calendrier romain général, usages de Côte d&apos;Ivoire (Épiphanie et Saint-Sacrement le dimanche). Les fêtes propres au diocèse sont ajoutées par le secrétariat dans le programme.</p>
    </main>
  );
}
