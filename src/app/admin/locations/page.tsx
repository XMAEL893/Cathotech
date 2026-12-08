import Link from "next/link";
import { db } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { creerAccesLocataire, encaisserLoyer, enregistrerLocal, modifierLocation, nouvelleLocation } from "@/app/actions/loyers";
import { moisPayablesLoyer, situationLocations } from "@/lib/loyers";
import { cleMois, libelleMois } from "@/lib/redevances";
import { dateCourte, fcfa, LIBELLE_PAIEMENT } from "@/lib/format";
import { Message } from "@/components/Message";

export const metadata = { title: "Magasins et locaux loués" };

const MOIS_COURTS = ["Janv", "Févr", "Mars", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"];

export default async function Locations({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const u = await utilisateurCourant();
  const gestion = aUnRole(u, ROLES_GESTION);
  const courant = cleMois();
  const annee = Number(courant.slice(0, 4));
  const [locaux, locations, encaisseAnnee, encaisseMois] = await Promise.all([
    db.local.findMany({ orderBy: [{ actif: "desc" }, { nom: "asc" }] }),
    situationLocations(),
    db.versementLoyer.aggregate({ where: { statut: "PAYEE", payeLe: { gte: new Date(Date.UTC(annee, 0, 1)) } }, _sum: { montant: true } }),
    db.versementLoyer.aggregate({ where: { statut: "PAYEE", mois: { has: courant } }, _sum: { montant: true } }),
  ]);
  const enCours = locations.filter((l) => !l.terminee);
  const attenduMois = enCours.filter((l) => l.dus.includes(courant)).reduce((s, l) => s + l.loyer, 0);
  const impayes = locations.reduce((s, l) => s + l.montantRetard, 0);
  const moisAnnee = Array.from({ length: 12 }, (_, i) => `${annee}-${String(i + 1).padStart(2, "0")}`);

  return (
    <>
      <h1>Magasins et locaux loués</h1>
      <p className="muted" style={{ marginTop: -8 }}>Les biens de l&apos;église loués chaque mois à des particuliers : locataires, loyers, impayés et reçus.</p>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <div className="grille-tuiles">
        <div className="carte tuile"><span className="muted petit">Locaux loués</span><span className="valeur">{enCours.length} / {locaux.filter((l) => l.actif).length}</span></div>
        <div className="carte tuile"><span className="muted petit">Loyers attendus ce mois</span><span className="valeur">{fcfa(attenduMois)}</span></div>
        <div className="carte tuile"><span className="muted petit">Reçus pour ce mois</span><span className="valeur">{fcfa(encaisseMois._sum.montant ?? 0)}</span></div>
        <div className="carte tuile"><span className="muted petit">Encaissé en {annee}</span><span className="valeur">{fcfa(encaisseAnnee._sum.montant ?? 0)}</span></div>
        <div className="carte tuile"><span className="muted petit">Impayés</span><span className="valeur" style={{ color: impayes ? "var(--rouge)" : undefined }}>{fcfa(impayes)}</span></div>
      </div>

      {locaux.length === 0 && <p className="carte muted">Aucun local pour l&apos;instant. Ajoutez vos magasins ci-dessous.</p>}
      <div className="grille">
        {locaux.map((local) => {
          const ici = locations.filter((l) => l.localId === local.id);
          const actuelle = ici.find((l) => !l.terminee);
          const anciennes = ici.filter((l) => l.terminee && l.retard.length > 0);
          return (
            <section className="carte pile" key={local.id} id={local.id} style={{ gap: 10, opacity: local.actif ? 1 : 0.6 }}>
              <div className="rangee" style={{ justifyContent: "space-between" }}>
                <div className="pile" style={{ gap: 0 }}>
                  <h2 style={{ margin: 0 }}>{local.nom}</h2>
                  <span className="muted petit">{[local.emplacement, local.description].filter(Boolean).join(" · ") || "—"}</span>
                </div>
                {actuelle ? (actuelle.retard.length ? <span className="pill pill-erreur">{actuelle.retard.length} mois impayé(s)</span> : <span className="pill pill-ok">À jour</span>) : <span className="pill pill-neutre">Libre</span>}
              </div>

              {actuelle && (
                <>
                  <div className="ligne" style={{ minHeight: 0, padding: "4px 0" }}>
                    <div className="pile" style={{ gap: 0 }}>
                      <strong>{actuelle.locataire}</strong>
                      <span className="muted petit">{[actuelle.activite, actuelle.telephone, `depuis ${libelleMois(actuelle.debut)}`, actuelle.fin && `jusqu'à ${libelleMois(actuelle.fin)}`].filter(Boolean).join(" · ")}</span>
                    </div>
                    <strong style={{ whiteSpace: "nowrap" }}>{fcfa(actuelle.loyer)} / mois</strong>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 3, textAlign: "center" }}>
                    {moisAnnee.map((m, i) => {
                      const paye = actuelle.payes.has(m);
                      const du = actuelle.dus.includes(m);
                      return (
                        <div key={m} title={libelleMois(m)}>
                          <div className="muted" style={{ fontSize: 10 }}>{MOIS_COURTS[i]}</div>
                          <span className={`pastille-mois${paye ? " paye" : du ? " retard" : ""}`} style={{ width: 22, height: 22, fontSize: 11 }}>{paye ? "✓" : du ? "✗" : "·"}</span>
                        </div>
                      );
                    })}
                  </div>
                  {actuelle.montantRetard > 0 && <p style={{ margin: 0, color: "var(--rouge)" }}>Reste à payer : <strong>{fcfa(actuelle.montantRetard)}</strong> ({actuelle.retard.map(libelleMois).join(", ")})</p>}
                  {!actuelle.utilisateurId && gestion && (
                    <details>
                      <summary className="petit" style={{ cursor: "pointer" }}>Donner au locataire son écran dans l&apos;application</summary>
                      <form action={creerAccesLocataire} className="formulaire" style={{ marginTop: 8 }}>
                        <p className="muted petit" style={{ margin: 0 }}>Même s&apos;il n&apos;est pas paroissien, il pourra voir ses loyers, payer par Mobile Money et garder ses reçus. Il ne verra rien d&apos;autre de l&apos;application.</p>
                        <input type="hidden" name="id" value={actuelle.id} />
                        <div className="form-ligne">
                          <label className="champ">Téléphone<input name="telephone" type="tel" defaultValue={actuelle.telephone ?? ""} required /></label>
                          <label className="champ">Mot de passe à lui donner<input name="motDePasse" type="text" autoComplete="off" /></label>
                        </div>
                        <button className="btn btn-second" type="submit" style={{ alignSelf: "flex-start" }}>Créer son accès</button>
                      </form>
                    </details>
                  )}

                  {gestion && (
                    <details>
                      <summary className="btn btn-petit">Encaisser un loyer</summary>
                      <form action={encaisserLoyer} className="pile" style={{ gap: 8, marginTop: 10 }}>
                        <input type="hidden" name="locationId" value={actuelle.id} />
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 6 }}>
                          {moisPayablesLoyer(actuelle).slice(0, 15).map((m) => (
                            <label key={m} className="choix" style={{ minHeight: 40, fontSize: 14 }}>
                              <span>{libelleMois(m)}{actuelle.retard.includes(m) ? " ⚠" : ""}</span>
                              <input type="checkbox" name="mois" value={m} defaultChecked={actuelle.retard.includes(m)} />
                            </label>
                          ))}
                        </div>
                        <div className="rangee" style={{ alignItems: "flex-end" }}>
                          <label className="champ" style={{ margin: 0 }}>Payé par
                            <select name="mode" defaultValue="ESPECES">{(["ESPECES", "ORANGE_MONEY", "MTN_MOMO", "MOOV_MONEY", "WAVE"] as const).map((m) => <option key={m} value={m}>{LIBELLE_PAIEMENT[m]}</option>)}</select>
                          </label>
                          <button className="btn" type="submit">Encaisser les mois cochés</button>
                        </div>
                      </form>
                    </details>
                  )}
                  {actuelle.versements.length > 0 && (
                    <details>
                      <summary className="petit" style={{ cursor: "pointer" }}>Derniers paiements ({actuelle.versements.length})</summary>
                      {actuelle.versements.slice(0, 12).map((v) => (
                        <div className="ligne" key={v.id} style={{ minHeight: 0, padding: "6px 0" }}>
                          <span className="petit">{v.mois.map(libelleMois).join(", ")}</span>
                          <span className="petit">{fcfa(v.montant)} · {v.payeLe ? dateCourte(v.payeLe) : ""} · <Link href={`/admin/locations/recu/${v.id}`}>reçu {v.numeroRecu}</Link></span>
                        </div>
                      ))}
                    </details>
                  )}
                  {gestion && (
                    <details>
                      <summary className="petit" style={{ cursor: "pointer" }}>Modifier le bail ou indiquer le départ du locataire</summary>
                      <form action={modifierLocation} className="formulaire" style={{ marginTop: 8 }}>
                        <input type="hidden" name="id" value={actuelle.id} />
                        <div className="form-ligne">
                          <label className="champ">Locataire<input name="locataire" defaultValue={actuelle.locataire} /></label>
                          <label className="champ">Téléphone<input name="telephone" type="tel" defaultValue={actuelle.telephone ?? ""} /></label>
                        </div>
                        <div className="form-ligne">
                          <label className="champ">Activité<input name="activite" defaultValue={actuelle.activite ?? ""} /></label>
                          <label className="champ">Loyer / mois<input name="loyer" inputMode="numeric" defaultValue={actuelle.loyer} /></label>
                          <label className="champ">Caution<input name="caution" inputMode="numeric" defaultValue={actuelle.caution || ""} /></label>
                        </div>
                        <label className="champ">Dernier mois du bail (si le locataire part)<input type="month" name="fin" defaultValue={actuelle.fin ?? ""} /></label>
                        <label className="champ">Remarques<input name="notes" defaultValue={actuelle.notes ?? ""} /></label>
                        <button className="btn btn-second" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer</button>
                      </form>
                    </details>
                  )}
                </>
              )}

              {anciennes.map((l) => (
                <p key={l.id} className="alerte alerte-erreur" style={{ margin: 0 }}>
                  Ancien locataire {l.locataire} : {fcfa(l.montantRetard)} impayés ({l.retard.map(libelleMois).join(", ")}).
                </p>
              ))}

              {!actuelle && gestion && local.actif && (
                <form action={nouvelleLocation} className="formulaire">
                  <input type="hidden" name="localId" value={local.id} />
                  <strong>Louer ce local</strong>
                  <div className="form-ligne">
                    <label className="champ">Locataire<input name="locataire" required /></label>
                    <label className="champ">Téléphone<input name="telephone" type="tel" /></label>
                  </div>
                  <div className="form-ligne">
                    <label className="champ">Activité<input name="activite" placeholder="Ex. : couture, quincaillerie" /></label>
                    <label className="champ">Loyer / mois<input name="loyer" inputMode="numeric" defaultValue={local.loyer || ""} required /></label>
                  </div>
                  <div className="form-ligne">
                    <label className="champ">Premier mois dû<input type="month" name="debut" defaultValue={courant} /></label>
                    <label className="champ">Caution versée<input name="caution" inputMode="numeric" /></label>
                  </div>
                  <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer la location</button>
                </form>
              )}

              {gestion && (
                <details>
                  <summary className="petit muted" style={{ cursor: "pointer" }}>Modifier la fiche du local</summary>
                  <form action={enregistrerLocal} className="formulaire" style={{ marginTop: 8 }}>
                    <input type="hidden" name="id" value={local.id} />
                    <div className="form-ligne">
                      <label className="champ">Nom<input name="nom" defaultValue={local.nom} /></label>
                      <label className="champ">Loyer habituel<input name="loyer" inputMode="numeric" defaultValue={local.loyer || ""} /></label>
                    </div>
                    <label className="champ">Emplacement<input name="emplacement" defaultValue={local.emplacement ?? ""} /></label>
                    <label className="champ">Description<input name="description" defaultValue={local.description ?? ""} /></label>
                    <label className="choix"><span>Local disponible à la location</span><input type="checkbox" name="actif" defaultChecked={local.actif} /></label>
                    <button className="btn btn-second" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer</button>
                  </form>
                </details>
              )}
            </section>
          );
        })}
      </div>

      {gestion && (
        <section className="carte" style={{ maxWidth: 640 }}>
          <h2>Ajouter un local</h2>
          <form action={enregistrerLocal} className="formulaire">
            <div className="form-ligne">
              <label className="champ">Nom<input name="nom" placeholder="Ex. : Magasin n°3" required /></label>
              <label className="champ">Loyer mensuel (F CFA)<input name="loyer" inputMode="numeric" /></label>
            </div>
            <label className="champ">Emplacement<input name="emplacement" placeholder="Ex. : façade du presbytère, côté marché" /></label>
            <label className="champ">Description<input name="description" placeholder="Ex. : 12 m², avec électricité" /></label>
            <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Ajouter</button>
          </form>
          <p className="muted petit">Les loyers encaissés entrent en comptabilité, rubrique « Loyers des magasins et locaux ».</p>
        </section>
      )}
    </>
  );
}
