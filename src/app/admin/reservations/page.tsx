import { db } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { demanderReservation, enregistrerRessource, traiterReservation } from "@/app/actions/reservations";
import { unitesLibres } from "@/lib/reservations";
import { dateIso, dateLongue, fcfa, heure } from "@/lib/format";
import { Message } from "@/components/Message";

export const metadata = { title: "Salles et matériel" };

function Action({ id, action, libelle, style = "btn-second", note = false }: { id: string; action: string; libelle: string; style?: string; note?: boolean }) {
  return (
    <form action={traiterReservation} className="rangee" style={{ gap: 6 }}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      {note && <input name="note" placeholder="Message (facultatif)" style={{ minHeight: 36, padding: "4px 10px", width: 180 }} />}
      <button className={`btn btn-petit ${style}`} type="submit">{libelle}</button>
    </form>
  );
}

export default async function ReservationsAdmin({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const u = await utilisateurCourant();
  const gestion = aUnRole(u, ROLES_GESTION);
  const maintenant = new Date();
  const [ressources, attente, avenir] = await Promise.all([
    db.ressource.findMany({ orderBy: [{ salle: "desc" }, { nom: "asc" }] }),
    db.reservation.findMany({ where: { statut: "EN_ATTENTE", fin: { gt: maintenant } }, include: { ressource: true }, orderBy: { debut: "asc" } }),
    db.reservation.findMany({ where: { statut: "CONFIRMEE", fin: { gt: new Date(maintenant.getTime() - 7 * 864e5) } }, include: { ressource: true }, orderBy: { debut: "asc" }, take: 100 }),
  ]);
  const dispo = await Promise.all(attente.map((r) => unitesLibres(r.ressourceId, r.debut, r.fin)));
  const actives = ressources.filter((r) => r.actif);

  return (
    <>
      <h1>Salles et matériel</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />

      <section className="carte">
        <h2>Demandes à traiter ({attente.length})</h2>
        {attente.length === 0 && <p className="muted">Aucune demande en attente.</p>}
        {attente.map((r, i) => (
          <div className="ligne" key={r.id} style={{ alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
            <div className="pile" style={{ flex: "1 1 280px" }}>
              <strong>{r.ressource.nom}{r.quantite > 1 ? ` × ${r.quantite}` : ""} · {dateLongue(r.debut)}, {heure(r.debut)} – {heure(r.fin)}</strong>
              <span className="muted petit">{r.demandeur}{r.telephone ? ` · ${r.telephone}` : ""} · {r.objet}{r.montant ? ` · ${fcfa(r.montant)}` : ""}</span>
              {dispo[i] < r.quantite && <span className="pill pill-attente" style={{ alignSelf: "flex-start" }}>Conflit : déjà réservé sur ce créneau</span>}
            </div>
            <div className="rangee" style={{ gap: 6 }}>
              <Action id={r.id} action="confirmer" libelle="Confirmer" style="" />
              <Action id={r.id} action="refuser" libelle="Refuser" style="btn-danger" note />
            </div>
          </div>
        ))}
      </section>

      <div className="grille">
        <section className="carte">
          <h2>Réservations confirmées</h2>
          {avenir.length === 0 && <p className="muted">Aucune réservation à venir.</p>}
          {avenir.map((r) => (
            <div className="ligne" key={r.id} style={{ alignItems: "flex-start" }}>
              <div className="pile" style={{ flex: 1 }}>
                <strong style={{ textTransform: "capitalize" }}>{dateLongue(r.debut)} · {heure(r.debut)} – {heure(r.fin)}</strong>
                <span>{r.ressource.nom}{r.quantite > 1 ? ` × ${r.quantite}` : ""}</span>
                <span className="muted petit">{r.demandeur}{r.telephone ? ` · ${r.telephone}` : ""} · {r.objet}</span>
                {r.montant > 0 && <span className="petit">{fcfa(r.montant)} · {r.encaisse ? <span className="pill pill-ok">Encaissé</span> : <span className="pill pill-attente">À encaisser</span>}</span>}
              </div>
              <div className="pile" style={{ gap: 6, alignItems: "flex-end" }}>
                {gestion && r.montant > 0 && !r.encaisse && <Action id={r.id} action="encaisser" libelle="Encaisser" style="" />}
                {r.debut > maintenant && <Action id={r.id} action="annuler" libelle="Annuler" style="btn-danger" />}
              </div>
            </div>
          ))}
        </section>

        <section className="carte">
          <h2>Réserver directement</h2>
          {actives.length === 0 ? <p className="muted">Ajoutez d&apos;abord une salle ou du matériel ci-dessous.</p> : (
            <form action={demanderReservation} className="formulaire">
              <input type="hidden" name="retour" value="admin" />
              <label className="champ">Salle ou matériel
                <select name="ressourceId">{actives.map((r) => <option key={r.id} value={r.id}>{r.nom}{!r.salle ? ` (${r.quantite})` : ""}</option>)}</select>
              </label>
              <div className="form-ligne">
                <label className="champ">Date<input type="date" name="date" defaultValue={dateIso(maintenant)} required /></label>
                <label className="champ">De<input type="time" name="de" defaultValue="09:00" required /></label>
                <label className="champ">À<input type="time" name="a" defaultValue="12:00" required /></label>
              </div>
              <div className="form-ligne">
                <label className="champ">Pour<input name="demandeur" placeholder="Nom, CEB ou mouvement" required /></label>
                <label className="champ">Téléphone<input name="telephone" type="tel" /></label>
              </div>
              <div className="form-ligne">
                <label className="champ">Objet<input name="objet" required /></label>
                <label className="champ" style={{ flex: "0 1 110px" }}>Quantité<input name="quantite" inputMode="numeric" defaultValue={1} /></label>
              </div>
              <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Réserver</button>
            </form>
          )}
        </section>
      </div>

      {gestion && (
        <section className="carte">
          <h2>Salles et matériel proposés</h2>
          {ressources.map((r) => (
            <form key={r.id} action={enregistrerRessource} className="form-ligne" style={{ alignItems: "flex-end" }}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="salle" value={r.salle ? "1" : "0"} />
              <label className="champ">{r.salle ? "Salle" : "Matériel"}<input name="nom" defaultValue={r.nom} /></label>
              <label className="champ">Description<input name="description" defaultValue={r.description ?? ""} /></label>
              {!r.salle && <label className="champ" style={{ flex: "0 1 100px" }}>Quantité<input name="quantite" inputMode="numeric" defaultValue={r.quantite} /></label>}
              <label className="champ" style={{ flex: "0 1 130px" }}>Tarif (F CFA)<input name="tarif" inputMode="numeric" defaultValue={r.tarif} /></label>
              <label className="choix" style={{ flex: "0 0 auto", minHeight: 46 }}><input type="checkbox" name="actif" defaultChecked={r.actif} />Proposé</label>
              <button className="btn btn-second btn-petit" type="submit">OK</button>
            </form>
          ))}
          <form action={enregistrerRessource} className="form-ligne" style={{ alignItems: "flex-end", marginTop: 12 }}>
            <label className="champ" style={{ flex: "0 1 150px" }}>Type
              <select name="salle"><option value="1">Salle</option><option value="0">Matériel</option></select>
            </label>
            <label className="champ">Nom<input name="nom" placeholder="Ex. : Salle Saint-Paul, Chaises…" required /></label>
            <label className="champ" style={{ flex: "0 1 100px" }}>Quantité<input name="quantite" inputMode="numeric" defaultValue={1} /></label>
            <label className="champ" style={{ flex: "0 1 130px" }}>Tarif (F CFA)<input name="tarif" inputMode="numeric" defaultValue={0} /></label>
            <button className="btn btn-petit" type="submit">Ajouter</button>
          </form>
          <p className="muted petit">Pour le matériel, le tarif s&apos;entend par unité. Les montants encaissés vont dans la comptabilité, rubrique « Location de salles ».</p>
        </section>
      )}
    </>
  );
}
