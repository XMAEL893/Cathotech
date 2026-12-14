import Link from "next/link";
import { db } from "@/lib/db";
import { ajouterTour, genererPlanning, modifierTour } from "@/app/actions/admin";
import { dateCourte, dateIso, jourUtc, LIBELLE_TOUR } from "@/lib/format";
import { Message } from "@/components/Message";
import { ChoixPeriode } from "@/components/ChoixPeriode";

function moisVoisin(mois: string, delta: number) {
  const [a, m] = mois.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function PlanningsAdmin({ searchParams }: { searchParams: Promise<{ mois?: string; ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const mois = /^\d{4}-\d{2}$/.test(sp.mois ?? "") ? sp.mois! : dateIso(jourUtc()).slice(0, 7);
  const [a, m] = mois.split("-").map(Number);
  const debut = new Date(Date.UTC(a, m - 1, 1));
  const fin = new Date(Date.UTC(a, m, 1));
  const [tours, cebs] = await Promise.all([
    db.tourPlanning.findMany({ where: { date: { gte: debut, lt: fin } }, include: { ceb: true }, orderBy: [{ date: "asc" }, { type: "asc" }] }),
    db.ceb.findMany({ where: { actif: true }, orderBy: { nom: "asc" } }),
  ]);
  const libelleMois = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(debut);

  return (
    <>
      <h1>Plannings · {libelleMois}</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <div className="rangee">
        <Link className="btn btn-second btn-petit" href={`/admin/plannings?mois=${moisVoisin(mois, -1)}`}>← Mois précédent</Link>
        <ChoixPeriode mode="mois" valeur={mois} motif="/admin/plannings?mois={a}-{mm}" />
        <Link className="btn btn-second btn-petit" href={`/admin/plannings?mois=${moisVoisin(mois, 1)}`}>Mois suivant →</Link>
        <form action={genererPlanning}>
          <input type="hidden" name="mois" value={mois} />
          <button className="btn btn-petit" type="submit">Générer le planning du mois</button>
        </form>
      </div>
      <p className="muted petit">La génération fait tourner les CEB actives à tour de rôle, sur les jours choisis dans les Paramètres. Les tours déjà prévus ne sont pas modifiés.</p>

      <div className="tableau-boite">
        <table style={{ minWidth: 720 }}>
          <thead><tr><th>Date</th><th>Tour</th><th>CEB et note</th></tr></thead>
          <tbody>
            {tours.length === 0 && <tr><td colSpan={3} className="muted">Aucun tour ce mois-ci.</td></tr>}
            {tours.map((t) => (
              <tr key={t.id}>
                <td style={{ whiteSpace: "nowrap", fontWeight: 500 }}>{dateCourte(t.date)}</td>
                <td>{LIBELLE_TOUR[t.type]}</td>
                <td>
                  <form action={modifierTour} className="rangee" style={{ gap: 6 }}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="mois" value={mois} />
                    <select name="cebId" defaultValue={t.cebId} aria-label="CEB" style={{ minHeight: 38 }}>
                      {!cebs.some((c) => c.id === t.cebId) && <option value={t.cebId}>{t.ceb.nom}</option>}
                      {cebs.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
                    </select>
                    <input name="note" defaultValue={t.note ?? ""} placeholder="Note" aria-label="Note" style={{ minHeight: 38, flex: "1 1 120px" }} />
                    <button className="btn btn-petit btn-second" type="submit" name="action" value="modifier">Enregistrer</button>
                    <button className="btn btn-petit btn-danger" type="submit" name="action" value="supprimer">Retirer</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="carte" style={{ maxWidth: 720 }}>
        <h2>Ajouter un tour</h2>
        <form action={ajouterTour} className="form-ligne">
          <input type="hidden" name="mois" value={mois} />
          <label className="champ">Date<input type="date" name="date" defaultValue={dateIso(debut)} required /></label>
          <label className="champ">Tour
            <select name="type">
              <option value="NETTOYAGE">{LIBELLE_TOUR.NETTOYAGE}</option>
              <option value="REPAS_PRETRES">{LIBELLE_TOUR.REPAS_PRETRES}</option>
            </select>
          </label>
          <label className="champ">CEB
            <select name="cebId" required>{cebs.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
          </label>
          <label className="champ">Note<input name="note" placeholder="Ex. : avant Noël" /></label>
          <button className="btn" type="submit">Ajouter</button>
        </form>
      </section>
    </>
  );
}
