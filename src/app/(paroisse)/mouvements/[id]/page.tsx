import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { peutGererMouvement } from "@/lib/mouvements";
import { ajouterMembre, enregistrerCotisation, enregistrerReunion, modifierMembre, reglerMouvement } from "@/app/actions/mouvements";
import { ContributionParoisse } from "@/components/ContributionParoisse";
import { dateCourte, fcfa, heure, LIBELLE_PAIEMENT, MOIS } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function GererMouvement({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const u = await exigerConnexion(`/mouvements/${id}`);
  if (!(await peutGererMouvement(u, id))) redirect("/mouvements");
  const maintenant = new Date();
  const periode = `${MOIS[maintenant.getMonth()]} ${maintenant.getFullYear()}`;
  const m = await db.mouvement.findUnique({
    where: { id },
    include: {
      membres: { where: { actif: true }, orderBy: [{ enAttente: "desc" }, { nom: "asc" }], include: { cotisations: { orderBy: { date: "desc" } } } },
      activites: { orderBy: { date: "desc" }, take: 20 },
    },
  });
  if (!m) notFound();
  const enAttente = m.membres.filter((x) => x.enAttente);
  const membres = m.membres.filter((x) => !x.enAttente);
  const totalPeriode = membres.reduce((s, x) => s + x.cotisations.filter((c) => c.periode === periode).reduce((t, c) => t + c.montant, 0), 0);
  const aJour = membres.filter((x) => x.cotisations.some((c) => c.periode === periode)).length;
  const annee = String(maintenant.getFullYear());
  const totalAnnee = membres.reduce((s, x) => s + x.cotisations.filter((c) => c.periode.endsWith(annee)).reduce((t, c) => t + c.montant, 0), 0);

  return (
    <main className="page">
      <Link href="/mouvements">← Mouvements</Link>
      <h1>{m.nom}</h1>
      {sp.ok && <p className="alerte alerte-ok" role="status">{sp.ok}</p>}
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}

      <div className="grille-tuiles">
        <div className="carte tuile"><span className="muted petit">Membres</span><span className="valeur">{membres.length}</span></div>
        <div className="carte tuile"><span className="muted petit">À jour pour {periode}</span><span className="valeur">{aJour} / {membres.length}</span></div>
        <div className="carte tuile"><span className="muted petit">Cotisations {periode}</span><span className="valeur">{fcfa(totalPeriode)}</span></div>
        <div className="carte tuile"><span className="muted petit">Cotisations {annee}</span><span className="valeur">{fcfa(totalAnnee)}</span></div>
      </div>

      <ContributionParoisse mouvementId={m.id} />

      {enAttente.length > 0 && (
        <section className="carte">
          <h2>Demandes d&apos;adhésion ({enAttente.length})</h2>
          {enAttente.map((x) => (
            <div className="ligne" key={x.id}>
              <span>{x.prenoms} {x.nom} · {x.telephone}</span>
              <div className="rangee">
                <form action={modifierMembre}><input type="hidden" name="mouvementId" value={m.id} /><input type="hidden" name="id" value={x.id} /><input type="hidden" name="action" value="accepter" /><button className="btn btn-petit" type="submit">Accepter</button></form>
                <form action={modifierMembre}><input type="hidden" name="mouvementId" value={m.id} /><input type="hidden" name="id" value={x.id} /><input type="hidden" name="action" value="retirer" /><button className="btn btn-petit btn-danger" type="submit">Refuser</button></form>
              </div>
            </div>
          ))}
        </section>
      )}

      <div className="tableau-boite">
        <table style={{ minWidth: 720 }}>
          <thead><tr><th>Membre</th><th>Téléphone</th><th>Fonction</th><th>{periode}</th><th>Total {annee}</th><th></th></tr></thead>
          <tbody>
            {membres.length === 0 && <tr><td colSpan={6} className="muted">Aucun membre.</td></tr>}
            {membres.map((x) => {
              const ceMois = x.cotisations.filter((c) => c.periode === periode).reduce((t, c) => t + c.montant, 0);
              return (
                <tr key={x.id}>
                  <td style={{ fontWeight: 500 }}>{x.nom} {x.prenoms}</td>
                  <td>{x.telephone ?? "—"}</td>
                  <td>
                    <form action={modifierMembre} className="rangee" style={{ gap: 6, flexWrap: "nowrap" }}>
                      <input type="hidden" name="mouvementId" value={m.id} /><input type="hidden" name="id" value={x.id} /><input type="hidden" name="action" value="fonction" />
                      <input name="fonction" defaultValue={x.fonction ?? ""} placeholder="—" aria-label="Fonction" style={{ minHeight: 36, width: 130 }} />
                      <button className="btn btn-petit btn-second" type="submit">OK</button>
                    </form>
                  </td>
                  <td>{ceMois ? <span className="pill pill-ok">{fcfa(ceMois)}</span> : <span className="pill pill-attente">Pas payé</span>}</td>
                  <td>{fcfa(x.cotisations.filter((c) => c.periode.endsWith(annee)).reduce((t, c) => t + c.montant, 0))}</td>
                  <td>
                    <form action={modifierMembre}><input type="hidden" name="mouvementId" value={m.id} /><input type="hidden" name="id" value={x.id} /><input type="hidden" name="action" value="retirer" /><button className="btn btn-petit btn-danger" type="submit">Retirer</button></form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grille">
        <section className="carte">
          <h2>Enregistrer une cotisation</h2>
          <form action={enregistrerCotisation} className="formulaire">
            <input type="hidden" name="mouvementId" value={m.id} />
            <label className="champ">Membre<select name="membreId" required>{membres.map((x) => <option key={x.id} value={x.id}>{x.nom} {x.prenoms}</option>)}</select></label>
            <div className="form-ligne">
              <label className="champ">Période<input name="periode" defaultValue={periode} required /></label>
              <label className="champ">Montant (F CFA)<input name="montant" inputMode="numeric" defaultValue={m.cotisation || ""} required /></label>
              <label className="champ">Payé par<select name="mode" defaultValue="ESPECES">{Object.entries(LIBELLE_PAIEMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            </div>
            <button className="btn btn-petit" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer</button>
          </form>
        </section>
        <section className="carte">
          <h2>Ajouter un membre</h2>
          <form action={ajouterMembre} className="formulaire">
            <input type="hidden" name="mouvementId" value={m.id} />
            <div className="form-ligne">
              <label className="champ">Nom<input name="nom" required /></label>
              <label className="champ">Prénoms<input name="prenoms" required /></label>
            </div>
            <div className="form-ligne">
              <label className="champ">Téléphone<input name="telephone" type="tel" /></label>
              <label className="champ">Fonction<input name="fonction" placeholder="Ex. : soprano, trésorier" /></label>
            </div>
            <button className="btn btn-petit" type="submit" style={{ alignSelf: "flex-start" }}>Ajouter</button>
          </form>
        </section>
      </div>

      <section className="carte">
        <h2>Réunions et activités</h2>
        <form action={enregistrerReunion} className="form-ligne">
          <input type="hidden" name="mouvementId" value={m.id} />
          <label className="champ">Titre<input name="titre" placeholder="Réunion hebdomadaire, répétition…" required /></label>
          <label className="champ">Date et heure<input type="datetime-local" name="date" required /></label>
          <label className="champ">Lieu<input name="lieu" /></label>
          <button className="btn btn-petit" type="submit">Ajouter</button>
        </form>
        {m.activites.map((a) => (
          <details key={a.id} style={{ borderTop: "1px solid var(--ligne)", padding: "10px 0" }}>
            <summary style={{ cursor: "pointer" }}>
              <strong>{dateCourte(a.date)} {heure(a.date)}</strong> · {a.titre}{a.lieu ? ` · ${a.lieu}` : ""}
              {a.compteRendu ? <span className="pill pill-ok" style={{ marginLeft: 8 }}>compte rendu</span> : null}
            </summary>
            <form action={enregistrerReunion} className="formulaire" style={{ marginTop: 8 }}>
              <input type="hidden" name="mouvementId" value={m.id} /><input type="hidden" name="id" value={a.id} />
              <label className="champ" style={{ maxWidth: 200 }}>Nombre de présents<input name="nbPresents" type="number" min={0} defaultValue={a.nbPresents ?? ""} /></label>
              <label className="champ">Compte rendu<textarea name="compteRendu" rows={3} defaultValue={a.compteRendu ?? ""} /></label>
              <button className="btn btn-petit btn-second" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer</button>
            </form>
          </details>
        ))}
      </section>

      <details className="carte">
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>Présentation et cotisation du mouvement</summary>
        <form action={reglerMouvement} className="formulaire" style={{ marginTop: 10 }}>
          <input type="hidden" name="mouvementId" value={m.id} />
          <label className="champ">Présentation (visible par les paroissiens)<textarea name="description" rows={3} defaultValue={m.description ?? ""} /></label>
          <label className="champ" style={{ maxWidth: 280 }}>Cotisation mensuelle (F CFA, 0 = aucune)<input name="cotisation" inputMode="numeric" defaultValue={m.cotisation} /></label>
          <button className="btn btn-petit" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer</button>
        </form>
      </details>
    </main>
  );
}
