import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { estResponsableMouvement, peutGererMouvement } from "@/lib/mouvements";
import { JOURS_SEMAINE, LIBELLE_SEMAINE, libelleRencontre, occurrences, ORDRE_JOURS, sansDoublon, trierRencontres } from "@/lib/rencontres";
import { ajouterMembre, ajouterRencontres, enregistrerCotisation, enregistrerReunion, modifierMembre, noterRencontre, reglerMouvement, supprimerRencontre } from "@/app/actions/mouvements";
import { ContributionParoisse } from "@/components/ContributionParoisse";
import { dateCourte, fcfa, heure, jourUtc, LIBELLE_PAIEMENT, MOIS } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function GererMouvement({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const u = await exigerConnexion(`/mouvements/${id}`);
  if (!(await peutGererMouvement(u, id))) redirect("/mouvements");
  // Les cotisations internes ne regardent que le responsable du mouvement, pas le secrétariat.
  const responsable = await estResponsableMouvement(u, id);
  const maintenant = new Date();
  const periode = `${MOIS[maintenant.getMonth()]} ${maintenant.getFullYear()}`;
  const m = await db.mouvement.findUnique({
    where: { id },
    include: {
      membres: { where: { actif: true }, orderBy: [{ enAttente: "desc" }, { nom: "asc" }], include: { cotisations: responsable ? { orderBy: { date: "desc" } } : false } },
      activites: { orderBy: { date: "desc" }, take: 20 },
      rencontres: true,
    },
  });
  if (!m) notFound();
  const enAttente = m.membres.filter((x) => x.enAttente);
  const membres = m.membres.filter((x) => !x.enAttente);
  const cot = (x: (typeof membres)[number]) => x.cotisations ?? [];
  const totalPeriode = membres.reduce((s, x) => s + cot(x).filter((c) => c.periode === periode).reduce((t, c) => t + c.montant, 0), 0);
  const aJour = membres.filter((x) => cot(x).some((c) => c.periode === periode)).length;
  const annee = String(maintenant.getFullYear());
  const rencontres = trierRencontres(m.rencontres);
  // Rencontres habituelles des 4 dernières semaines, pour en noter le compte rendu sans saisir de date
  const aujourdhui = jourUtc();
  const passees = occurrences(rencontres, new Date(aujourdhui.getTime() - 28 * 86400000), maintenant).reverse().slice(0, 6);
  const cr = new Map(m.activites.map((a) => [a.date.getTime(), a]));
  const prochaines = sansDoublon(occurrences(rencontres, maintenant, new Date(aujourdhui.getTime() + 15 * 86400000)), m.activites).slice(0, 4);
  const totalAnnee = membres.reduce((s, x) => s + cot(x).filter((c) => c.periode.endsWith(annee)).reduce((t, c) => t + c.montant, 0), 0);

  return (
    <main className="page">
      <Link href="/mouvements">← Mouvements</Link>
      <h1>{m.nom}</h1>
      {sp.ok && <p className="alerte alerte-ok" role="status">{sp.ok}</p>}
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}

      <div className="grille-tuiles">
        <div className="carte tuile"><span className="muted petit">Membres</span><span className="valeur">{membres.length}</span></div>
        {responsable && (
          <>
            <div className="carte tuile"><span className="muted petit">À jour pour {periode}</span><span className="valeur">{aJour} / {membres.length}</span></div>
            <div className="carte tuile"><span className="muted petit">Cotisations {periode}</span><span className="valeur">{fcfa(totalPeriode)}</span></div>
            <div className="carte tuile"><span className="muted petit">Cotisations {annee}</span><span className="valeur">{fcfa(totalAnnee)}</span></div>
          </>
        )}
      </div>
      {responsable
        ? <p className="muted petit">🔒 Les cotisations des membres sont internes au mouvement : vous seul(e), en tant que responsable, les voyez. Elles n&apos;apparaissent pas au secrétariat.</p>
        : <p className="muted petit">🔒 Les cotisations internes des membres ne sont visibles que par le responsable du mouvement.</p>}

      <ContributionParoisse mouvementId={m.id} />

      {enAttente.length > 0 && (
        <section className="carte">
          <h2>Demandes d&apos;adhésion ({enAttente.length})</h2>
          {enAttente.map((x) => (
            <div className="ligne" key={x.id}>
              <span>{x.prenoms} {x.nom} · {x.telephone ?? <span className="pill pill-attente">Numéro manquant : adhésion non valide</span>}</span>
              <div className="rangee">
                <form action={modifierMembre}><input type="hidden" name="mouvementId" value={m.id} /><input type="hidden" name="id" value={x.id} /><input type="hidden" name="action" value="accepter" /><button className="btn btn-petit" type="submit">Accepter</button></form>
                <form action={modifierMembre}><input type="hidden" name="mouvementId" value={m.id} /><input type="hidden" name="id" value={x.id} /><input type="hidden" name="action" value="retirer" /><button className="btn btn-petit btn-danger" type="submit">Refuser</button></form>
              </div>
            </div>
          ))}
        </section>
      )}

      <div className="tableau-boite">
        <table style={{ minWidth: responsable ? 720 : 520 }}>
          <thead><tr><th>Membre</th><th>Téléphone</th><th>Fonction</th>{responsable && <><th>{periode}</th><th>Total {annee}</th></>}<th></th></tr></thead>
          <tbody>
            {membres.length === 0 && <tr><td colSpan={responsable ? 6 : 4} className="muted">Aucun membre.</td></tr>}
            {membres.map((x) => {
              const ceMois = cot(x).filter((c) => c.periode === periode).reduce((t, c) => t + c.montant, 0);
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
                  {responsable && (
                    <>
                      <td>{ceMois ? <span className="pill pill-ok">{fcfa(ceMois)}</span> : <span className="pill pill-attente">Pas payé</span>}</td>
                      <td>{fcfa(cot(x).filter((c) => c.periode.endsWith(annee)).reduce((t, c) => t + c.montant, 0))}</td>
                    </>
                  )}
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
        {responsable && <section className="carte">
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
        </section>}
        <section className="carte">
          <h2>Ajouter un membre</h2>
          <form action={ajouterMembre} className="formulaire">
            <input type="hidden" name="mouvementId" value={m.id} />
            <div className="form-ligne">
              <label className="champ">Nom<input name="nom" required /></label>
              <label className="champ">Prénoms<input name="prenoms" required /></label>
            </div>
            <div className="form-ligne">
              <label className="champ">Téléphone (obligatoire)<input name="telephone" type="tel" required minLength={8} /></label>
              <label className="champ">Fonction<input name="fonction" placeholder="Ex. : soprano, trésorier" /></label>
            </div>
            <button className="btn btn-petit" type="submit" style={{ alignSelf: "flex-start" }}>Ajouter</button>
          </form>
        </section>
      </div>

      <section className="carte">
        <h2>Jours de rencontre</h2>
        <p className="muted petit">Les jours habituels où le groupe se retrouve (réunion, répétition, prière). Ils s&apos;affichent chaque semaine dans l&apos;agenda de la paroisse, sans avoir à saisir de date.</p>
        {rencontres.length === 0 && <p className="muted">Aucun jour de rencontre indiqué.</p>}
        {rencontres.map((r) => (
          <div className="ligne" key={r.id}>
            <div className="pile">
              <strong>{libelleRencontre(r)}</strong>
              <span className="muted petit">{r.titre}{r.lieu ? ` · ${r.lieu}` : ""}</span>
            </div>
            <form action={supprimerRencontre}>
              <input type="hidden" name="mouvementId" value={m.id} /><input type="hidden" name="id" value={r.id} />
              <button className="btn btn-petit btn-danger" type="submit">Retirer</button>
            </form>
          </div>
        ))}
        <form action={ajouterRencontres} className="formulaire" style={{ marginTop: 12 }}>
          <input type="hidden" name="mouvementId" value={m.id} />
          <fieldset className="champ" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend>Jour(s)</legend>
            <div className="rangee" style={{ gap: 6 }}>
              {ORDRE_JOURS.map((j) => (
                <label key={j} className="puce" style={{ cursor: "pointer", gap: 6 }}>
                  <input type="checkbox" name="jour" value={j} /> {JOURS_SEMAINE[j].replace(/^./, (c) => c.toUpperCase())}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="form-ligne">
            <label className="champ">Fréquence
              <select name="semaine" defaultValue="">
                <option value="">Chaque semaine</option>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Le {LIBELLE_SEMAINE[n]} du mois</option>)}
              </select>
            </label>
            <label className="champ">Heure<input type="time" name="heure" defaultValue="18:00" required /></label>
            <label className="champ">Objet<input name="titre" placeholder="Réunion, répétition, prière…" required /></label>
            <label className="champ">Lieu<input name="lieu" placeholder="Salle paroissiale" /></label>
          </div>
          <button className="btn btn-petit" type="submit" style={{ alignSelf: "flex-start" }}>Ajouter</button>
        </form>
        {prochaines.length > 0 && (
          <p className="petit" style={{ marginTop: 10 }}>
            Prochaines : {prochaines.map((o) => `${dateCourte(o.date)} ${heure(o.date)}`).join(" · ")}
          </p>
        )}
      </section>

      {passees.length > 0 && (
        <section className="carte">
          <h2>Comptes rendus des dernières rencontres</h2>
          {passees.map((o) => {
            const deja = cr.get(o.date.getTime());
            return (
              <details key={o.cle} style={{ borderTop: "1px solid var(--ligne)", padding: "10px 0" }}>
                <summary style={{ cursor: "pointer" }}>
                  <strong>{dateCourte(o.date)} {heure(o.date)}</strong> · {o.titre}{o.lieu ? ` · ${o.lieu}` : ""}
                  {deja?.compteRendu ? <span className="pill pill-ok" style={{ marginLeft: 8 }}>compte rendu</span> : null}
                </summary>
                <form action={noterRencontre} className="formulaire" style={{ marginTop: 8 }}>
                  <input type="hidden" name="mouvementId" value={m.id} /><input type="hidden" name="rencontreId" value={o.id} /><input type="hidden" name="date" value={o.date.getTime()} />
                  <label className="champ" style={{ maxWidth: 200 }}>Nombre de présents<input name="nbPresents" type="number" min={0} defaultValue={deja?.nbPresents ?? ""} /></label>
                  <label className="champ">Compte rendu<textarea name="compteRendu" rows={3} defaultValue={deja?.compteRendu ?? ""} /></label>
                  <button className="btn btn-petit btn-second" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer</button>
                </form>
              </details>
            );
          })}
        </section>
      )}

      <details className="carte">
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>Activité exceptionnelle à une date précise (retraite, concert, sortie…)</summary>
        <form action={enregistrerReunion} className="form-ligne" style={{ marginTop: 10 }}>
          <input type="hidden" name="mouvementId" value={m.id} />
          <label className="champ">Titre<input name="titre" placeholder="Retraite, concert, sortie…" required /></label>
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
      </details>

      <details className="carte">
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>{responsable ? "Présentation et cotisation du mouvement" : "Présentation du mouvement"}</summary>
        <form action={reglerMouvement} className="formulaire" style={{ marginTop: 10 }}>
          <input type="hidden" name="mouvementId" value={m.id} />
          <label className="champ">Présentation (visible par les paroissiens)<textarea name="description" rows={3} defaultValue={m.description ?? ""} /></label>
          {responsable && <label className="champ" style={{ maxWidth: 280 }}>Cotisation mensuelle (F CFA, 0 = aucune)<input name="cotisation" inputMode="numeric" defaultValue={m.cotisation} /></label>}
          <button className="btn btn-petit" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer</button>
        </form>
      </details>
    </main>
  );
}
