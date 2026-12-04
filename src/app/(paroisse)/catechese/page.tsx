import { db, getParametres } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { inscrireEnfant } from "@/app/actions/catechese";
import { anneePastorale, APPEL_ACTIF, CATEGORIES_CATE, denierAttendu, LIBELLE_CATEGORIE_CATE, LIBELLE_STATUT_CATE } from "@/lib/catechese";
import { payerDenierCatechumene } from "@/app/actions/offrandes";
import { fcfa } from "@/lib/format";

export const metadata = { title: "Catéchèse" };
export const dynamic = "force-dynamic";

export default async function CatecheseParent({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const u = await exigerConnexion("/catechese");
  const sp = await searchParams;
  const annee = anneePastorale();
  const [p, groupes, mesInscriptions] = await Promise.all([
    getParametres(),
    db.groupeCatechese.findMany({ where: { actif: true, anneePastorale: annee }, orderBy: [{ niveau: "asc" }, { nom: "asc" }] }),
    db.inscriptionCatechese.findMany({
      where: { utilisateurId: u.id },
      include: { groupe: true, presences: true, contributions: { where: { statut: "PAYEE" }, select: { montant: true } } },
      orderBy: { creeLe: "desc" },
    }),
  ]);
  return (
    <main className="page page-etroite">
      <h1>Catéchèse {annee}</h1>
      {sp.ok && <p className="alerte alerte-ok" role="status">{sp.ok}</p>}
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}

      {mesInscriptions.length > 0 && (
        <section className="carte">
          <h2>Mes inscriptions</h2>
          {mesInscriptions.map((i) => {
            const presents = i.presences.filter((p) => p.present).length;
            return (
              <div className="ligne" key={i.id}>
                <div className="pile">
                  <strong>{i.prenoms} {i.nom}</strong>
                  <span className="muted petit">{LIBELLE_CATEGORIE_CATE[i.categorie]}</span>
                  <span className="muted petit">{i.groupe.nom} · {[i.groupe.horaire, i.groupe.lieu].filter(Boolean).join(" · ")}</span>
                  {APPEL_ACTIF && i.presences.length > 0 && <span className="petit">Présent(e) à {presents} séance(s) sur {i.presences.length}</span>}
                </div>
                <div className="pile" style={{ alignItems: "flex-end", gap: 6 }}>
                  <span className={i.statut === "SACREMENT_RECU" ? "pill pill-ok" : "pill pill-neutre"}>{LIBELLE_STATUT_CATE[i.statut]}</span>
                  {(() => {
                    const du = denierAttendu(p, i.categorie);
                    const paye = i.contributions.reduce((t, c) => t + c.montant, 0);
                    if (!du) return null;
                    if (paye >= du) return <span className="pill pill-ok">Denier payé</span>;
                    return (
                      <form action={payerDenierCatechumene}>
                        <input type="hidden" name="inscriptionId" value={i.id} />
                        <button className="btn btn-petit btn-or" type="submit" style={{ whiteSpace: "nowrap" }}>Payer le denier · {fcfa(du - paye)}</button>
                      </form>
                    );
                  })()}
                </div>
              </div>
            );
          })}
        </section>
      )}

      <section className="carte">
        <h2>Inscrire un enfant (ou moi-même)</h2>
        {groupes.length === 0 ? (
          <p className="muted">Les inscriptions ne sont pas encore ouvertes pour cette année.</p>
        ) : (
          <form action={inscrireEnfant} className="formulaire">
            <label className="champ">Groupe
              <select name="groupeId" required>
                {groupes.map((g) => <option key={g.id} value={g.id}>{g.niveau} · {g.nom}{g.horaire ? ` (${g.horaire})` : ""}</option>)}
              </select>
            </label>
            <div className="form-ligne">
              <label className="champ">Nom<input name="nom" defaultValue={u.nom} required /></label>
              <label className="champ">Prénoms<input name="prenoms" required /></label>
            </div>
            <label className="champ">Date de naissance<input type="date" name="dateNaissance" /></label>
            <input type="hidden" name="parent" value={`${u.prenoms} ${u.nom}`} />
            <input type="hidden" name="telephone" value={u.telephone} />
            <label className="champ">Catégorie
              <select name="categorie" defaultValue="ENFANT">{CATEGORIES_CATE.map((c) => <option key={c} value={c}>{LIBELLE_CATEGORIE_CATE[c]}{denierAttendu(p, c) ? ` · denier ${fcfa(denierAttendu(p, c))}` : ""}</option>)}</select>
            </label>
            <label className="choix"><input type="checkbox" name="baptise" /><span>Déjà baptisé(e)</span><span /></label>
            <label className="champ">Paroisse du baptême (si baptisé)<input name="baptemeLieu" /></label>
            <button className="btn" type="submit">Inscrire</button>
          </form>
        )}
      </section>
    </main>
  );
}
