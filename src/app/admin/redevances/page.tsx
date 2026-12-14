import Link from "next/link";
import { db } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { annulerVersement, appliquerRedevance, encaisserVersement, reglerRedevance } from "@/app/actions/redevances";
import { cleMois, libelleMois, moisPayables, situationMouvements, TYPES_GROUPE } from "@/lib/redevances";
import { dateCourte, fcfa, LIBELLE_PAIEMENT, MOIS } from "@/lib/format";
import { Message } from "@/components/Message";
import { ChoixPeriode } from "@/components/ChoixPeriode";

export const metadata = { title: "Contributions des mouvements" };

const centre = { textAlign: "center" as const, padding: "8px 4px" };

export default async function Redevances({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string; annee?: string }> }) {
  const sp = await searchParams;
  const u = await utilisateurCourant();
  const gestion = aUnRole(u, ROLES_GESTION);
  const courant = cleMois();
  const annee = Number(sp.annee) || Number(courant.slice(0, 4));
  const moisAnnee = Array.from({ length: 12 }, (_, i) => `${annee}-${String(i + 1).padStart(2, "0")}`);
  const [groupes, versements] = await Promise.all([
    situationMouvements(),
    db.versementMouvement.findMany({ where: { statut: "PAYEE" }, include: { mouvement: true }, orderBy: { payeLe: "desc" }, take: 30 }),
  ]);
  const concernes = groupes.filter((g) => g.redevance > 0);
  const encaisseAnnee = (await db.versementMouvement.aggregate({ where: { statut: "PAYEE", payeLe: { gte: new Date(Date.UTC(annee, 0, 1)), lt: new Date(Date.UTC(annee + 1, 0, 1)) } }, _sum: { montant: true } }))._sum.montant ?? 0;
  const retardTotal = concernes.reduce((s, g) => s + g.montantRetard, 0);
  const aJour = concernes.filter((g) => g.retard.length === 0).length;

  return (
    <>
      <h1>Contributions des mouvements</h1>
      <p className="muted" style={{ marginTop: -8 }}>Le montant que chaque mouvement, association, chorale ou groupe de prière verse chaque mois à la paroisse.</p>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <div className="grille-tuiles">
        <div className="carte tuile"><span className="muted petit">Groupes qui contribuent</span><span className="valeur">{concernes.length}</span></div>
        <div className="carte tuile"><span className="muted petit">À jour en {MOIS[Number(courant.slice(5)) - 1].toLowerCase()}</span><span className="valeur">{aJour} / {concernes.length}</span></div>
        <div className="carte tuile"><span className="muted petit">Encaissé en {annee}</span><span className="valeur">{fcfa(encaisseAnnee)}</span></div>
        <div className="carte tuile"><span className="muted petit">Retards à recouvrer</span><span className="valeur">{fcfa(retardTotal)}</span></div>
      </div>

      <div className="rangee" style={{ justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>Année {annee}</h2>
        <div className="rangee">
          <Link className="btn btn-petit btn-second" href={`/admin/redevances?annee=${annee - 1}`}>← {annee - 1}</Link>
          <ChoixPeriode mode="annee" valeur={String(annee)} motif="/admin/redevances?annee={a}" />
          <Link className="btn btn-petit btn-second" href={`/admin/redevances?annee=${annee + 1}`}>{annee + 1} →</Link>
        </div>
      </div>
      <div className="tableau-boite">
        <table>
          <thead>
            <tr><th>Groupe</th><th style={{ textAlign: "right" }}>Par mois</th>{["Janv", "Févr", "Mars", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"].map((m) => <th key={m} style={centre}>{m}</th>)}<th style={{ textAlign: "right" }}>Retard</th></tr>
          </thead>
          <tbody>
            {groupes.length === 0 && <tr><td colSpan={15} className="muted">Aucun mouvement. Ajoutez-les dans Paramètres.</td></tr>}
            {groupes.map((g) => (
              <tr key={g.id}>
                <td><strong>{g.nom}</strong><div className="muted petit">{g.type}</div></td>
                <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>{g.redevance ? fcfa(g.redevance) : "—"}</td>
                {moisAnnee.map((m) => {
                  const du = g.dus.includes(m);
                  const paye = g.payes.has(m);
                  return (
                    <td key={m} style={centre} title={libelleMois(m)}>
                      {paye ? <span className="pastille-mois paye" aria-label="payé">✓</span>
                        : du ? <span className="pastille-mois retard" aria-label="en retard">✗</span>
                        : <span className="pastille-mois" aria-label="pas dû">·</span>}
                    </td>
                  );
                })}
                <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>{g.montantRetard ? <strong style={{ color: "var(--rouge)" }}>{fcfa(g.montantRetard)}</strong> : g.redevance ? <span className="pill pill-ok">À jour</span> : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted petit" style={{ marginTop: -8 }}>✓ payé · ✗ dû et pas encore payé · un mois payé d&apos;avance apparaît aussi en ✓.</p>

      {gestion && concernes.length > 0 && (
        <section className="carte">
          <h2>Enregistrer un versement reçu au bureau</h2>
          <div className="pile" style={{ gap: 8 }}>
            {concernes.map((g) => {
              const payables = moisPayables(g);
              return (
                <details key={g.id} className="ligne" style={{ display: "block" }}>
                  <summary style={{ cursor: "pointer" }}><strong>{g.nom}</strong> <span className="muted petit">· {g.retard.length ? `${g.retard.length} mois en retard` : "à jour"}</span></summary>
                  <form action={encaisserVersement} className="pile" style={{ gap: 10, marginTop: 10 }}>
                    <input type="hidden" name="mouvementId" value={g.id} />
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 6 }}>
                      {payables.slice(0, 18).map((m) => (
                        <label key={m} className="choix" style={{ minHeight: 40, fontSize: 14 }}>
                          <span>{libelleMois(m)}{g.retard.includes(m) ? " ⚠" : ""}</span>
                          <input type="checkbox" name="mois" value={m} defaultChecked={g.retard.includes(m)} />
                        </label>
                      ))}
                    </div>
                    <div className="rangee" style={{ alignItems: "flex-end" }}>
                      <label className="champ" style={{ margin: 0 }}>Payé par
                        <select name="mode" defaultValue="ESPECES">{(["ESPECES", "ORANGE_MONEY", "MTN_MOMO", "MOOV_MONEY", "WAVE"] as const).map((m) => <option key={m} value={m}>{LIBELLE_PAIEMENT[m]}</option>)}</select>
                      </label>
                      <button className="btn" type="submit">Encaisser les mois cochés ({fcfa(g.redevance)} / mois)</button>
                    </div>
                  </form>
                </details>
              );
            })}
          </div>
        </section>
      )}

      {gestion && (
        <div className="grille">
          <section className="carte">
            <h2>Montant de chaque groupe</h2>
            {groupes.map((g) => (
              <form key={g.id} action={reglerRedevance} className="form-ligne" style={{ borderTop: "1px solid var(--ligne)", paddingTop: 10, alignItems: "flex-end" }}>
                <input type="hidden" name="id" value={g.id} />
                <label className="champ" style={{ flex: "2 1 160px" }}>{g.nom}
                  <select name="type" defaultValue={g.type}>{TYPES_GROUPE.map((t) => <option key={t}>{t}</option>)}</select>
                </label>
                <label className="champ" style={{ flex: "1 1 110px" }}>F CFA / mois<input name="redevance" inputMode="numeric" defaultValue={g.redevance || ""} placeholder="0" /></label>
                <label className="champ" style={{ flex: "1 1 140px" }}>À partir de<input type="month" name="depuis" defaultValue={g.redevanceDepuis ?? courant} /></label>
                <button className="btn btn-petit btn-second" type="submit">OK</button>
              </form>
            ))}
          </section>
          <section className="carte">
            <h2>Même montant pour plusieurs groupes</h2>
            <form action={appliquerRedevance} className="formulaire">
              <div className="form-ligne">
                <label className="champ">Groupes<select name="type" defaultValue=""><option value="">Tous les groupes actifs</option>{TYPES_GROUPE.map((t) => <option key={t} value={t}>Seulement : {t}</option>)}</select></label>
                <label className="champ">F CFA / mois<input name="redevance" inputMode="numeric" required /></label>
              </div>
              <label className="champ">À partir de<input type="month" name="depuis" defaultValue={courant} /></label>
              <button className="btn btn-second" type="submit" style={{ alignSelf: "flex-start" }}>Appliquer</button>
            </form>
            <p className="muted petit">Les responsables de chaque groupe voient ce qu&apos;ils doivent dans la page de leur groupe et peuvent payer par Mobile Money. L&apos;argent entre en comptabilité, rubrique « Contributions des mouvements ».</p>
          </section>
        </div>
      )}

      <section className="carte">
        <h2>Derniers versements</h2>
        {versements.length === 0 && <p className="muted">Aucun versement pour l&apos;instant.</p>}
        {versements.map((v) => (
          <div className="ligne" key={v.id}>
            <div className="pile">
              <strong>{v.mouvement.nom} · {fcfa(v.montant)}</strong>
              <span className="muted petit">{v.mois.map(libelleMois).join(", ")} · {v.payeLe ? dateCourte(v.payeLe) : ""} · {v.modePaiement ? LIBELLE_PAIEMENT[v.modePaiement] : ""} · reçu {v.numeroRecu}</span>
            </div>
            {aUnRole(u, ["ADMIN"]) && <form action={annulerVersement}><input type="hidden" name="id" value={v.id} /><button className="btn btn-petit btn-danger" type="submit">Annuler</button></form>}
          </div>
        ))}
      </section>
    </>
  );
}
