import Link from "next/link";
import { db } from "@/lib/db";
import { utilisateurCourant } from "@/lib/auth";
import { annulerMaReservation, demanderReservation } from "@/app/actions/reservations";
import { LIBELLE_STATUT_RESA } from "@/lib/reservations";
import { dateIso, dateLongue, fcfa, heure } from "@/lib/format";

export const metadata = { title: "Réserver une salle ou du matériel" };
export const dynamic = "force-dynamic";

const PILL = { EN_ATTENTE: "pill-attente", CONFIRMEE: "pill-ok", REFUSEE: "pill-neutre", ANNULEE: "pill-neutre" } as const;

export default async function Reservations({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const u = await utilisateurCourant();
  const maintenant = new Date();
  const dans30 = new Date(maintenant.getTime() + 30 * 864e5);
  const [ressources, occupees, mes] = await Promise.all([
    db.ressource.findMany({ where: { actif: true }, orderBy: [{ salle: "desc" }, { nom: "asc" }] }),
    db.reservation.findMany({ where: { statut: "CONFIRMEE", fin: { gt: maintenant }, debut: { lt: dans30 } }, include: { ressource: true }, orderBy: { debut: "asc" } }),
    u ? db.reservation.findMany({ where: { utilisateurId: u.id, fin: { gt: new Date(maintenant.getTime() - 7 * 864e5) } }, include: { ressource: true }, orderBy: { debut: "asc" } }) : [],
  ]);
  const parJour = new Map<string, typeof occupees>();
  for (const r of occupees) {
    const k = dateIso(r.debut);
    parJour.set(k, [...(parJour.get(k) ?? []), r]);
  }

  return (
    <main className="page page-etroite">
      <h1>Salles et matériel</h1>
      <p className="muted">Réservez une salle paroissiale ou du matériel (chaises, bâches, sonorisation…) pour une réunion, une fête ou des obsèques. Le secrétariat confirme chaque demande.</p>
      {sp.ok && <p className="alerte alerte-ok" role="status">{sp.ok}</p>}
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}

      {mes.length > 0 && (
        <section className="carte">
          <h2>Mes réservations</h2>
          {mes.map((r) => (
            <div className="ligne" key={r.id}>
              <div className="pile">
                <strong>{r.ressource.nom}{r.quantite > 1 ? ` × ${r.quantite}` : ""}</strong>
                <span className="muted petit">{dateLongue(r.debut)} · {heure(r.debut)} – {heure(r.fin)} · {r.objet}</span>
                {r.montant > 0 && <span className="muted petit">Participation : {fcfa(r.montant)}{r.encaisse ? " · réglée" : ""}</span>}
                {r.note && <span className="petit">Secrétariat : {r.note}</span>}
              </div>
              <div className="pile" style={{ alignItems: "flex-end", gap: 6 }}>
                <span className={`pill ${PILL[r.statut]}`}>{LIBELLE_STATUT_RESA[r.statut]}</span>
                {(r.statut === "EN_ATTENTE" || r.statut === "CONFIRMEE") && r.debut > maintenant && (
                  <form action={annulerMaReservation}><input type="hidden" name="id" value={r.id} /><button className="btn btn-petit btn-danger" type="submit">Annuler</button></form>
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {ressources.length === 0 ? (
        <p className="muted">Aucune salle ni matériel n&apos;est encore proposé à la réservation.</p>
      ) : u ? (
        <section className="carte">
          <h2>Nouvelle demande</h2>
          <form action={demanderReservation} className="formulaire">
            <label className="champ">Salle ou matériel
              <select name="ressourceId" required>
                {ressources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nom}{!r.salle ? ` (${r.quantite} disponibles)` : ""}{r.tarif ? ` · ${fcfa(r.tarif)}${r.salle ? "" : " l'unité"}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-ligne">
              <label className="champ">Date<input type="date" name="date" min={dateIso(maintenant)} required /></label>
              <label className="champ">De<input type="time" name="de" defaultValue="09:00" required /></label>
              <label className="champ">À<input type="time" name="a" defaultValue="12:00" required /></label>
            </div>
            <div className="form-ligne">
              <label className="champ">Objet<input name="objet" placeholder="Ex. : réunion de la CEB, veillée funèbre…" required /></label>
              <label className="champ" style={{ flex: "0 1 120px" }}>Quantité<input name="quantite" inputMode="numeric" defaultValue={1} /></label>
            </div>
            <p className="muted petit">La quantité ne compte que pour le matériel.</p>
            <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Envoyer la demande</button>
          </form>
        </section>
      ) : (
        <Link className="btn" href="/connexion?retour=/reservations">Se connecter pour réserver</Link>
      )}

      <h2>Déjà réservé (30 prochains jours)</h2>
      {parJour.size === 0 && <p className="muted">Rien de réservé pour le moment : tout est libre.</p>}
      {Array.from(parJour.values()).map((liste) => (
        <section className="carte" key={liste[0].id}>
          <h3 style={{ margin: 0, textTransform: "capitalize" }}>{dateLongue(liste[0].debut)}</h3>
          {liste.map((r) => (
            <div className="ligne" key={r.id}>
              <span>{r.ressource.nom}{r.quantite > 1 ? ` × ${r.quantite}` : ""}</span>
              <span className="muted">{heure(r.debut)} – {heure(r.fin)}</span>
            </div>
          ))}
        </section>
      ))}
    </main>
  );
}
