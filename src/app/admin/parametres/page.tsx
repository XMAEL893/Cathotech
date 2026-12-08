import { db, getParametres } from "@/lib/db";
import { aUnRole, exigerRole } from "@/lib/auth";
import { enregistrerCeb, enregistrerCompte, enregistrerMouvement, enregistrerParoisse, enregistrerTypeOffrande } from "@/app/actions/admin";
import { fcfa, JOURS, LIBELLE_ROLE } from "@/lib/format";
import { anneePastorale } from "@/lib/catechese";
import { Message } from "@/components/Message";
import type { Role } from "@prisma/client";
import { libelleEspace, RUBRIQUES_ADMIN } from "@/lib/espaces";

const ROLES: Role[] = ["ADMIN", "SECRETARIAT", "PRETRE", "RESPONSABLE_CEB", "RESPONSABLE_MOUVEMENT", "CATECHISTE", "PAROISSIEN", "LOCATAIRE"];
const ORDRE_JOURS = [1, 2, 3, 4, 5, 6, 0];

export default async function Parametres({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string; compte?: string; tel?: string }> }) {
  const sp = await searchParams;
  const u = await exigerRole(["ADMIN", "SECRETARIAT"]);
  const admin = aUnRole(u, ["ADMIN"]);
  const [p, cebs, types, mouvements, equipe, groupes] = await Promise.all([
    getParametres(),
    db.ceb.findMany({ orderBy: { nom: "asc" }, include: { responsables: true, _count: { select: { familles: true } } } }),
    db.typeOffrande.findMany({ orderBy: [{ ordre: "asc" }, { montant: "asc" }] }),
    db.mouvement.findMany({ orderBy: { nom: "asc" } }),
    db.utilisateur.findMany({ where: { OR: [{ NOT: { roles: { equals: ["PAROISSIEN"] } } }, { NOT: { espaces: { isEmpty: true } } }] }, include: { cebsGerees: true, mouvementsGeres: true, groupesCatechese: true }, orderBy: { nom: "asc" } }),
    db.groupeCatechese.findMany({ where: { actif: true, anneePastorale: { gte: anneePastorale() } }, orderBy: [{ anneePastorale: "asc" }, { nom: "asc" }] }),
  ]);
  const rolesProposes = ROLES.filter((r) => admin || r !== "ADMIN");
  // Compte à modifier : choisi dans la liste, ou cherché par numéro.
  const telCherche = (sp.tel ?? "").replace(/[^\d+]/g, "");
  const choisi = sp.compte || telCherche
    ? await db.utilisateur.findFirst({
        where: sp.compte ? { id: sp.compte } : { telephone: telCherche },
        include: { cebsGerees: true, mouvementsGeres: true, groupesCatechese: true },
      })
    : null;

  return (
    <>
      <h1>Paramètres</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <p className="muted">Tout se règle ici, sans toucher au code.</p>

      <div className="grille" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))" }}>
        {admin && (
          <section className="carte">
            <h2>La paroisse</h2>
            <form action={enregistrerParoisse} className="formulaire">
              <label className="champ">Nom de la paroisse<input name="nomParoisse" defaultValue={p.nomParoisse} /></label>
              <label className="champ">Diocèse (pour les rapports)<input name="nomDiocese" defaultValue={p.nomDiocese} /></label>
              <label className="champ">Horaires des messes<textarea name="horaires" rows={4} defaultValue={p.horaires} /></label>
              <fieldset>
                <legend>Jours du nettoyage de l&apos;église</legend>
                <div className="rangee" style={{ gap: 6 }}>
                  {ORDRE_JOURS.map((j) => (
                    <label className="choix" key={j} style={{ minHeight: 44, padding: "0 12px" }}>
                      <input type="checkbox" name="joursNettoyage" value={j} defaultChecked={p.joursNettoyage.includes(j)} />{JOURS[j]}
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Jours du repas des prêtres</legend>
                <div className="rangee" style={{ gap: 6 }}>
                  {ORDRE_JOURS.map((j) => (
                    <label className="choix" key={j} style={{ minHeight: 44, padding: "0 12px" }}>
                      <input type="checkbox" name="joursRepas" value={j} defaultChecked={p.joursRepas.includes(j)} />{JOURS[j]}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="champ">Denier du culte : montant annuel indicatif (F CFA, 0 = libre)<input name="montantDenier" inputMode="numeric" defaultValue={p.montantDenier} /></label>
              <fieldset>
                <legend>Denier du culte des catéchumènes (F CFA par an, selon la catégorie)</legend>
                <div className="form-ligne">
                  <label className="champ">Enfant<input name="denierEnfant" inputMode="numeric" defaultValue={p.denierEnfant} /></label>
                  <label className="champ">Jeune<input name="denierJeune" inputMode="numeric" defaultValue={p.denierJeune} /></label>
                  <label className="champ">Adulte<input name="denierAdulte" inputMode="numeric" defaultValue={p.denierAdulte} /></label>
                </div>
              </fieldset>
              <label className="champ">Repas concernés<input name="repasDetail" defaultValue={p.repasDetail} placeholder="Midi et soir" /></label>
              <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer</button>
            </form>
          </section>
        )}

        <section className="carte">
          <h2>CEB ({cebs.filter((c) => c.actif).length} actives)</h2>
          {cebs.map((c) => (
            <form action={enregistrerCeb} className="form-ligne" key={c.id} style={{ borderTop: "1px solid var(--ligne)", paddingTop: 10 }}>
              <input type="hidden" name="id" value={c.id} />
              <label className="champ">Nom<input name="nom" defaultValue={c.nom} /></label>
              <label className="champ">Quartier<input name="quartier" defaultValue={c.quartier ?? ""} /></label>
              <label className="choix" style={{ flex: "0 0 auto", minHeight: 46 }}><input type="checkbox" name="actif" defaultChecked={c.actif} />Active</label>
              <button className="btn btn-petit btn-second" type="submit">Enregistrer</button>
              <span className="muted petit" style={{ flexBasis: "100%" }}>
                {c._count.familles} famille(s) · Responsables : {c.responsables.map((r) => `${r.prenoms} ${r.nom}`).join(", ") || "à nommer (section Comptes)"}
              </span>
            </form>
          ))}
          <form action={enregistrerCeb} className="form-ligne" style={{ borderTop: "1px solid var(--ligne)", paddingTop: 10 }}>
            <label className="champ">Nouvelle CEB<input name="nom" placeholder="CEB Saint-…" required /></label>
            <label className="champ">Quartier<input name="quartier" /></label>
            <button className="btn btn-petit btn-ajout" type="submit">+ Ajouter une CEB</button>
          </form>
        </section>

        {admin && (
          <section className="carte">
            <h2>Offrandes de messe</h2>
            {types.map((t) => (
              <form action={enregistrerTypeOffrande} className="form-ligne" key={t.id} style={{ borderTop: "1px solid var(--ligne)", paddingTop: 10 }}>
                <input type="hidden" name="id" value={t.id} />
                <label className="champ">Type<input name="nom" defaultValue={t.nom} /></label>
                <label className="champ" style={{ flex: "0 1 130px" }}>Montant (F CFA)<input name="montant" inputMode="numeric" defaultValue={t.montant} /></label>
                <label className="champ" style={{ flex: "0 1 90px" }}>Messes<input name="nbMesses" inputMode="numeric" defaultValue={t.nbMesses} /></label>
                <label className="choix" style={{ flex: "0 0 auto", minHeight: 46 }}><input type="checkbox" name="actif" defaultChecked={t.actif} />Proposé</label>
                <button className="btn btn-petit btn-second" type="submit">Enregistrer</button>
              </form>
            ))}
            <form action={enregistrerTypeOffrande} className="form-ligne" style={{ borderTop: "1px solid var(--ligne)", paddingTop: 10 }}>
              <label className="champ">Nouveau type<input name="nom" placeholder="Ex. : Messe chantée" required /></label>
              <label className="champ" style={{ flex: "0 1 130px" }}>Montant<input name="montant" inputMode="numeric" required /></label>
              <label className="champ" style={{ flex: "0 1 90px" }}>Messes<input name="nbMesses" inputMode="numeric" defaultValue={1} /></label>
              <button className="btn btn-petit btn-ajout" type="submit">+ Ajouter</button>
            </form>
            <p className="muted petit">Exemple affiché aux paroissiens : {types[0] ? `${types[0].nom}, ${fcfa(types[0].montant)}` : "aucun type"}.</p>
          </section>
        )}

        <section className="carte">
          <h2>Mouvements</h2>
          {mouvements.map((m) => (
            <form action={enregistrerMouvement} className="form-ligne" key={m.id} style={{ borderTop: "1px solid var(--ligne)", paddingTop: 10 }}>
              <input type="hidden" name="id" value={m.id} />
              <label className="champ">Nom<input name="nom" defaultValue={m.nom} /></label>
              <label className="choix" style={{ flex: "0 0 auto", minHeight: 46 }}><input type="checkbox" name="actif" defaultChecked={m.actif} />Actif</label>
              <button className="btn btn-petit btn-second" type="submit">Enregistrer</button>
            </form>
          ))}
          <form action={enregistrerMouvement} className="form-ligne" style={{ borderTop: "1px solid var(--ligne)", paddingTop: 10 }}>
            <label className="champ">Nouveau mouvement<input name="nom" placeholder="Ex. : Chorale Sainte-Cécile" required /></label>
            <button className="btn btn-petit btn-ajout" type="submit">+ Ajouter</button>
          </form>
        </section>

        {(
          <section className="carte">
            <h2>Comptes et rôles</h2>
            <p className="muted petit">
              Les paroissiens créent leur compte eux-mêmes avec « Inscription ». Pour donner un rôle à quelqu&apos;un qui a déjà un compte, cherchez son numéro
              ou cliquez sur « Modifier ». Pour créer un compte, remplissez aussi nom, prénoms et mot de passe.
              Si quelqu&apos;un a oublié son mot de passe, cherchez son numéro et donnez-lui un nouveau mot de passe.
              {!admin && " Seul l'administrateur peut donner ou retirer le rôle d'administrateur."}
            </p>
            {equipe.map((e) => (
              <div className="ligne" key={e.id}>
                <div className="pile">
                  <span style={{ fontWeight: 500 }}>{e.prenoms} {e.nom} · {e.telephone}</span>
                  <span className="muted petit">{e.espaces.length > 0 && !e.roles.some((r) => r === "ADMIN" || r === "SECRETARIAT" || r === "PRETRE") ? `Accès limité : ${e.espaces.map(libelleEspace).join(", ")} · ` : ""}{e.roles.map((r) => LIBELLE_ROLE[r]).join(", ")}{[...e.cebsGerees, ...e.mouvementsGeres, ...e.groupesCatechese].length ? ` (${[...e.cebsGerees, ...e.mouvementsGeres, ...e.groupesCatechese].map((c) => c.nom).join(", ")})` : ""}</span>
                </div>
                {(admin || !e.roles.includes("ADMIN")) && <a className="btn btn-petit btn-second" href={`/admin/parametres?compte=${e.id}#compte`}>Modifier</a>}
              </div>
            ))}
            <form method="get" action="/admin/parametres#compte" className="form-ligne" style={{ alignItems: "flex-end", borderTop: "1px solid var(--ligne)", paddingTop: 12 }}>
              <label className="champ">Chercher un paroissien par son numéro<input name="tel" type="tel" defaultValue={sp.tel ?? ""} /></label>
              <button className="btn btn-petit btn-second" type="submit">Chercher</button>
            </form>
            {telCherche && !choisi && <p className="muted petit">Aucun compte avec ce numéro : remplissez le formulaire pour le créer.</p>}
            <form id="compte" key={choisi?.id ?? "nouveau"} action={enregistrerCompte} className="formulaire" style={{ borderTop: "1px solid var(--ligne)", paddingTop: 12 }}>
              <h3 style={{ margin: 0 }}>{choisi ? `Modifier le compte de ${choisi.prenoms} ${choisi.nom}` : "Nouveau compte"}</h3>
              {choisi && <a className="petit" href="/admin/parametres#compte">Créer plutôt un nouveau compte</a>}
              <label className="champ">Téléphone<input name="telephone" type="tel" required defaultValue={choisi?.telephone ?? telCherche} readOnly={!!choisi} /></label>
              {!choisi && <div className="form-ligne">
                <label className="champ">Nom<input name="nom" /></label>
                <label className="champ">Prénoms<input name="prenoms" /></label>
              </div>}
              <label className="champ">Mot de passe (nouveau compte, ou pour remplacer un mot de passe oublié)<input name="motDePasse" type="text" autoComplete="off" /></label>
              <fieldset>
                <legend>Rôles</legend>
                <div className="rangee" style={{ gap: 6 }}>
                  {rolesProposes.map((r) => (
                    <label className="choix" key={r} style={{ minHeight: 44, padding: "0 12px" }}>
                      <input type="checkbox" name="roles" value={r} defaultChecked={choisi ? choisi.roles.includes(r) : r === "PAROISSIEN"} />{LIBELLE_ROLE[r]}
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Écran dédié dans l&apos;espace secrétariat (accès limité)</legend>
                <p className="muted petit" style={{ marginTop: 0 }}>Pour une personne qui ne s&apos;occupe que d&apos;un service (ex. le bureau de la catéchèse, la trésorerie) : cochez ses pages. Elle ne verra que celles-ci, et pourra y travailler comme le secrétariat. Inutile pour l&apos;administrateur, le secrétariat et les prêtres, qui voient déjà tout.</p>
                <div className="pile" style={{ gap: 8 }}>
                  {RUBRIQUES_ADMIN.map((r) => {
                    const liens = r.liens.filter((l) => l.href !== "/admin");
                    return liens.length ? (
                      <div key={r.titre}>
                        <div className="petit muted" style={{ fontWeight: 600, marginBottom: 4 }}>{r.titre}</div>
                        <div className="rangee" style={{ gap: 6 }}>
                          {liens.map((l) => (
                            <label className="choix" key={l.href} style={{ minHeight: 40, padding: "0 10px", fontSize: 14 }}>
                              <input type="checkbox" name="espaces" value={l.href} defaultChecked={choisi?.espaces.includes(l.href) ?? false} />{l.libelle}
                            </label>
                          ))}
                        </div>
                      </div>
                    ) : null;
                  })}
                </div>
              </fieldset>
              <label className="champ">Responsable des CEB (facultatif)
                <select name="cebsGerees" multiple style={{ minHeight: 100, padding: 8 }} defaultValue={choisi?.cebsGerees.map((c) => c.id) ?? []}>
                  {cebs.filter((c) => c.actif).map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
                </select>
              </label>
              <label className="champ">Responsable des mouvements (facultatif)
                <select name="mouvementsGeres" multiple style={{ minHeight: 100, padding: 8 }} defaultValue={choisi?.mouvementsGeres.map((m) => m.id) ?? []}>
                  {mouvements.filter((m) => m.actif).map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
                </select>
              </label>
              <label className="champ">Catéchiste des groupes (facultatif)
                <select name="groupesCatechese" multiple style={{ minHeight: 100, padding: 8 }} defaultValue={choisi?.groupesCatechese.map((g) => g.id) ?? []}>
                  {groupes.map((g) => <option key={g.id} value={g.id}>{g.nom} · {g.anneePastorale}</option>)}
                </select>
              </label>
              <p className="muted petit">Sur ordinateur, maintenez Ctrl pour choisir plusieurs éléments dans une liste.</p>
              <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer le compte</button>
            </form>
          </section>
        )}
      </div>
    </>
  );
}
