import Link from "next/link";
import { notFound } from "next/navigation";
import { db, getParametres } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { changerStatutCatechumene, creerSeance, encaisserDenierCatechumene, enregistrerDecisions, enregistrerGroupe, inscrireAuSecretariat } from "@/app/actions/catechese";
import { APPEL_ACTIF, CATEGORIES_CATE, denierAttendu, LIBELLE_CATEGORIE_CATE, LIBELLE_STATUT_CATE, NIVEAUX, niveauSuivant } from "@/lib/catechese";
import { dateCourte, dateIso, dateNumerique, fcfa, jourUtc, sacrementParType } from "@/lib/format";
import { Message } from "@/components/Message";

/**
 * Page d'un groupe de catéchèse, partagée entre l'espace secrétariat (base = /admin/catechese)
 * et l'espace du catéchiste (base = /catechese/groupe). Seule l'équipe peut modifier le groupe
 * et inscrire au registre des sacrements.
 */
export async function VueGroupe({ id, sp, base, equipe }: { id: string; sp: { ok?: string; erreur?: string; modifier?: string }; base: string; equipe: boolean }) {
  const [p, moi] = await Promise.all([getParametres(), utilisateurCourant()]);
  const gestion = aUnRole(moi, ROLES_GESTION);
  const g = await db.groupeCatechese.findUnique({
    where: { id },
    include: {
      inscriptions: { include: { presences: true, contributions: { where: { statut: "PAYEE" }, select: { montant: true } } }, orderBy: [{ nom: "asc" }, { prenoms: "asc" }] },
      seances: { include: { presences: true }, orderBy: { date: "desc" } },
    },
  });
  if (!g) notFound();
  const nbSeances = g.seances.filter((s) => s.presences.length > 0).length;
  const sacrement = g.sacrementVise ? sacrementParType(g.sacrementVise) : null;

  const suivant = niveauSuivant(g.niveau);
  const actifs = g.inscriptions.filter((i) => i.statut !== "ABANDON");
  const FinAnnee = () => (
    <section className="carte">
      <h2>Fin d&apos;année : passage</h2>
      <p className="muted petit">
        Indiquez pour chaque enfant s&apos;il passe {suivant ? `en ${suivant}` : "(fin du parcours)"} ou s&apos;il redouble la {g.niveau}. Le secrétariat
        réinscrira ensuite tout le monde pour l&apos;année suivante en un clic.
      </p>
      {actifs.length === 0 && <p className="muted">Aucun inscrit.</p>}
      {actifs.length > 0 && (
        <form action={enregistrerDecisions} className="formulaire">
          <input type="hidden" name="groupeId" value={g.id} />
          <input type="hidden" name="base" value={base} />
          {actifs.map((i) => (
            <div className="ligne" key={i.id}>
              <span>{i.nom} {i.prenoms}</span>
              {i.suiteCreee ? (
                <span className="pill pill-ok">{i.decision === "REDOUBLE" ? "Redouble · réinscrit" : suivant ? `Passe en ${suivant} · réinscrit` : "Parcours terminé"}</span>
              ) : (
                <select name={`decision_${i.id}`} defaultValue={i.decision ?? ""} aria-label={`Décision pour ${i.prenoms}`} style={{ minHeight: 40 }}>
                  <option value="">Pas encore décidé</option>
                  <option value="PASSE">{suivant ? `Passe en ${suivant}` : "Termine le parcours"}</option>
                  <option value="REDOUBLE">Redouble</option>
                </select>
              )}
            </div>
          ))}
          <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer les décisions</button>
        </form>
      )}
    </section>
  );

  return (
    <>
      {equipe ? <Link href={`/admin/catechese?annee=${g.anneePastorale}`}>← Catéchèse {g.anneePastorale}</Link> : <Link href="/catechese">← Catéchèse</Link>}
      <h1>{g.nom}</h1>
      <p className="muted">{g.niveau}{sacrement ? ` · prépare à : ${sacrement.libelle.toLowerCase()}` : ""} · {[g.horaire, g.lieu, g.catechistes && `catéchiste(s) : ${g.catechistes}`].filter(Boolean).join(" · ")}</p>
      <Message ok={sp.ok} erreur={sp.erreur} />

      <div className="tableau-boite">
        <table style={{ minWidth: 980 }}>
          <thead><tr><th>Nom et prénoms</th><th>Naissance</th><th>Parent · téléphone</th><th>Baptisé(e)</th>{APPEL_ACTIF && <th>Présence</th>}<th>Catégorie et statut</th><th>Denier du culte</th></tr></thead>
          <tbody>
            {g.inscriptions.length === 0 && <tr><td colSpan={APPEL_ACTIF ? 7 : 6} className="muted">Aucun inscrit.</td></tr>}
            {g.inscriptions.map((i) => {
              const presents = i.presences.filter((p) => p.present).length;
              const taux = nbSeances ? Math.round((presents / nbSeances) * 100) : null;
              return (
                <tr key={i.id} style={{ opacity: i.statut === "ABANDON" ? 0.55 : 1 }}>
                  <td style={{ fontWeight: 500 }}>{i.nom} {i.prenoms}</td>
                  <td>{dateNumerique(i.dateNaissance) || "—"}</td>
                  <td className="petit">{[i.parent, i.telephone].filter(Boolean).join(" · ") || "—"}</td>
                  <td>{i.baptise ? `Oui${i.baptemeLieu ? ` (${i.baptemeLieu})` : ""}` : <span className="pill pill-attente">Non</span>}</td>
                  {APPEL_ACTIF && <td style={{ whiteSpace: "nowrap" }}>{taux === null ? "—" : <span className={taux >= 75 ? "pill pill-ok" : "pill pill-attente"}>{presents}/{nbSeances} · {taux} %</span>}</td>}
                  <td>
                    <form action={changerStatutCatechumene} className="rangee" style={{ gap: 6, flexWrap: "nowrap" }}>
                      <input type="hidden" name="id" value={i.id} />
                      <select name="categorie" defaultValue={i.categorie} aria-label="Catégorie" style={{ minHeight: 36 }}>
                        {CATEGORIES_CATE.map((c) => <option key={c} value={c}>{LIBELLE_CATEGORIE_CATE[c]}</option>)}
                      </select>
                      <select name="statut" defaultValue={i.statut} aria-label="Statut" style={{ minHeight: 36 }}>
                        {Object.entries(LIBELLE_STATUT_CATE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                      <button className="btn btn-petit btn-second" type="submit">OK</button>
                      <input type="hidden" name="base" value={base} />
                      {equipe && sacrement && i.statut === "ADMIS" && (
                        <Link className="btn btn-petit" href={`/admin/sacrements/nouveau?registre=${sacrement.slug}&nom=${encodeURIComponent(i.nom)}&prenoms=${encodeURIComponent(i.prenoms)}&dateNaissance=${i.dateNaissance ? dateIso(i.dateNaissance) : ""}`}>
                          Inscrire au registre
                        </Link>
                      )}
                    </form>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {(() => {
                      const du = denierAttendu(p, i.categorie);
                      const paye = i.contributions.reduce((t, c) => t + c.montant, 0);
                      const reste = Math.max(0, du - paye);
                      return (
                        <div className="pile" style={{ gap: 4 }}>
                          {du === 0 ? <span className="muted petit">Montant à fixer dans Paramètres</span>
                            : reste === 0 ? <span className="pill pill-ok">Payé · {fcfa(paye)}</span>
                            : <span className="pill pill-attente">{fcfa(paye)} / {fcfa(du)}</span>}
                          {gestion && reste > 0 && (
                            <form action={encaisserDenierCatechumene} className="rangee" style={{ gap: 4, flexWrap: "nowrap" }}>
                              <input type="hidden" name="inscriptionId" value={i.id} />
                              <input type="hidden" name="base" value={base} />
                              <input name="montant" inputMode="numeric" defaultValue={reste} aria-label="Montant reçu" style={{ minHeight: 34, width: 90, padding: "0 8px" }} />
                              <button className="btn btn-petit btn-second" type="submit">Encaisser</button>
                            </form>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grille">
        <FinAnnee />
        {APPEL_ACTIF && (
        <section className="carte">
          <h2>Séances et présences</h2>
          <form action={creerSeance} className="form-ligne">
            <input type="hidden" name="groupeId" value={g.id} />
            <input type="hidden" name="base" value={base} />
            <label className="champ">Date<input type="date" name="date" defaultValue={dateIso(jourUtc())} required /></label>
            <label className="champ">Thème<input name="theme" placeholder="Ex. : Le Notre Père" /></label>
            <button className="btn" type="submit">Faire l&apos;appel</button>
          </form>
          {g.seances.map((s) => (
            <div className="ligne" key={s.id}>
              <div className="pile">
                <Link href={`${base}/${g.id}/seance/${s.id}`} style={{ fontWeight: 500 }}>{dateCourte(s.date)}{s.theme ? ` · ${s.theme}` : ""}</Link>
                <span className="muted petit">{s.presences.length ? `${s.presences.filter((p) => p.present).length} présent(s) sur ${s.presences.length}` : "Appel non fait"}</span>
              </div>
            </div>
          ))}
        </section>
        )}

        <section className="carte">
          <h2>Inscrire quelqu&apos;un</h2>
          <form action={inscrireAuSecretariat} className="formulaire">
            <input type="hidden" name="groupeId" value={g.id} />
            <input type="hidden" name="base" value={base} />
            <div className="form-ligne">
              <label className="champ">Nom<input name="nom" required /></label>
              <label className="champ">Prénoms<input name="prenoms" required /></label>
            </div>
            <div className="form-ligne">
              <label className="champ">Date de naissance<input type="date" name="dateNaissance" /></label>
              <label className="champ">Parent ou tuteur<input name="parent" /></label>
              <label className="champ">Téléphone<input name="telephone" type="tel" /></label>
            </div>
            <div className="form-ligne">
<label className="champ">Catégorie
                <select name="categorie" defaultValue="ENFANT">{CATEGORIES_CATE.map((c) => <option key={c} value={c}>{LIBELLE_CATEGORIE_CATE[c]}</option>)}</select>
              </label>
              <label className="choix" style={{ flex: "0 0 auto", minHeight: 46 }}><input type="checkbox" name="baptise" />Baptisé(e)</label>
              <label className="champ">Paroisse du baptême<input name="baptemeLieu" /></label>
            </div>
            <button className="btn btn-petit" type="submit" style={{ alignSelf: "flex-start" }}>Inscrire</button>
          </form>
        </section>
      </div>

      {equipe && (
      <details className="carte" open={!!sp.modifier}>
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>Modifier le groupe</summary>
        <form action={enregistrerGroupe} className="formulaire" style={{ marginTop: 12 }}>
          <input type="hidden" name="id" value={g.id} />
          <input type="hidden" name="anneePastorale" value={g.anneePastorale} />
          <div className="form-ligne">
            <label className="champ">Nom<input name="nom" defaultValue={g.nom} required /></label>
            <label className="champ">Niveau<select name="niveau" defaultValue={g.niveau}>{Array.from(new Set([g.niveau, ...NIVEAUX])).map((n) => <option key={n}>{n}</option>)}</select></label>
            <label className="champ">Prépare au sacrement
              <select name="sacrementVise" defaultValue={g.sacrementVise ?? ""}>
                <option value="">Aucun</option><option value="BAPTEME">Baptême</option><option value="PREMIERE_COMMUNION">Première communion</option><option value="CONFIRMATION">Confirmation</option><option value="MARIAGE">Mariage</option>
              </select>
            </label>
          </div>
          <div className="form-ligne">
            <label className="champ">Catéchiste(s)<input name="catechistes" defaultValue={g.catechistes ?? ""} /></label>
            <label className="champ">Jour et heure<input name="horaire" defaultValue={g.horaire ?? ""} /></label>
            <label className="champ">Lieu<input name="lieu" defaultValue={g.lieu ?? ""} /></label>
            <label className="choix" style={{ flex: "0 0 auto", minHeight: 46 }}><input type="checkbox" name="actif" defaultChecked={g.actif} />Actif</label>
          </div>
          <button className="btn btn-second" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer</button>
        </form>
      </details>
      )}
    </>
  );
}
