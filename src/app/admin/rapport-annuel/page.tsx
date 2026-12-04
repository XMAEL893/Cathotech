import Link from "next/link";
import { db, getParametres } from "@/lib/db";
import { exigerRole, ROLES_EQUIPE } from "@/lib/auth";
import { bilanPeriode } from "@/lib/compta";
import { CATEGORIES_CATE, LIBELLE_CATEGORIE_CATE, ANNEES_CATE } from "@/lib/catechese";
import { fcfa, SACREMENTS } from "@/lib/format";
import { BoutonImprimer } from "@/components/BoutonImprimer";

export const metadata = { title: "Rapport annuel" };

const droite = { textAlign: "right" as const };
const n = (x: number) => new Intl.NumberFormat("fr-FR").format(x).replace(/ | /g, " ");

function ageAu(naissance: Date | null, d: Date) {
  if (!naissance) return null;
  let a = d.getUTCFullYear() - naissance.getUTCFullYear();
  if (d.getUTCMonth() < naissance.getUTCMonth() || (d.getUTCMonth() === naissance.getUTCMonth() && d.getUTCDate() < naissance.getUTCDate())) a--;
  return a;
}

export default async function RapportAnnuel({ searchParams }: { searchParams: Promise<{ annee?: string }> }) {
  await exigerRole(ROLES_EQUIPE);
  const sp = await searchParams;
  const courante = new Date().getUTCFullYear();
  const annee = Number(sp.annee) || courante;
  const debut = new Date(Date.UTC(annee, 0, 1));
  const fin = new Date(Date.UTC(annee + 1, 0, 1));
  const periode = { gte: debut, lt: fin };
  const anneesCate = [`${annee - 1}-${annee}`, `${annee}-${annee + 1}`];

  const [p, actes, inscriptions, messes, nbComptes, nbFamilles, nbParoissiens, cebs, mouvements, membres, visites, extraits, b] = await Promise.all([
    getParametres(),
    db.acteSacrement.findMany({ where: { dateCelebration: periode }, select: { type: true, sexe: true, dateNaissance: true, dateCelebration: true } }),
    db.inscriptionCatechese.findMany({ where: { groupe: { anneePastorale: { in: anneesCate } } }, select: { statut: true, categorie: true, decision: true, groupe: { select: { anneePastorale: true, niveau: true } } } }),
    db.demandeMesse.groupBy({ by: ["statut"], where: { dateSouhaitee: periode }, _count: true }),
    db.utilisateur.count(),
    db.famille.count(),
    db.paroissien.count(),
    db.ceb.count({ where: { actif: true } }),
    db.mouvement.count({ where: { actif: true } }),
    db.membreMouvement.count(),
    db.visiteMalade.findMany({ where: { date: periode, faite: true }, select: { communion: true, onction: true, confession: true } }),
    db.demandeExtrait.count({ where: { creeLe: periode, statut: { in: ["PRET", "RETIRE"] } } }),
    bilanPeriode(debut, fin),
  ]);

  const parType = SACREMENTS.map((s) => {
    const liste = actes.filter((a) => a.type === s.type);
    const ages = liste.map((a) => ageAu(a.dateNaissance, a.dateCelebration));
    return {
      ...s,
      total: liste.length,
      hommes: liste.filter((a) => a.sexe === "Masculin").length,
      femmes: liste.filter((a) => a.sexe === "Féminin").length,
      moins7: ages.filter((x) => x !== null && x < 7).length,
      plus7: ages.filter((x) => x !== null && x >= 7).length,
    };
  });
  const bapteme = parType.find((t) => t.type === "BAPTEME")!;
  const messesPayees = messes.filter((m) => m.statut !== "EN_ATTENTE_PAIEMENT" && m.statut !== "ANNULEE").reduce((s, m) => s + m._count, 0);
  const messesCelebrees = messes.find((m) => m.statut === "CELEBREE")?._count ?? 0;

  return (
    <>
      <div className="rangee sans-impression" style={{ justifyContent: "space-between" }}>
        <form className="rangee" style={{ alignItems: "flex-end" }}>
          <label className="champ" style={{ margin: 0 }}>Année
            <select name="annee" defaultValue={annee}>{Array.from({ length: 6 }, (_, i) => courante - i).map((a) => <option key={a}>{a}</option>)}</select>
          </label>
          <button className="btn btn-second" type="submit">Afficher</button>
        </form>
        <BoutonImprimer libelle="Imprimer ou enregistrer en PDF" />
      </div>
      <article className="carte extrait" style={{ maxWidth: 860 }}>
        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <div className="muted">{p.nomDiocese}</div>
          <div><strong>Paroisse {p.nomParoisse}</strong></div>
          <h1 style={{ margin: "12px 0 4px" }}>Rapport statistique annuel {annee}</h1>
          <div className="muted petit">Du 1er janvier au 31 décembre {annee}{annee === courante ? ` (chiffres arrêtés au ${new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Africa/Abidjan" }).format(new Date())})` : ""}</div>
        </div>

        <h3 style={{ margin: "20px 0 8px" }}>1. Sacrements célébrés</h3>
        <table>
          <thead><tr><th>Sacrement</th><th style={droite}>Total</th><th style={droite}>Hommes</th><th style={droite}>Femmes</th></tr></thead>
          <tbody>
            {parType.map((t) => (
              <tr key={t.type}><td>{t.registre}</td><td style={droite}><strong>{t.total}</strong></td><td style={droite}>{t.type === "MARIAGE" ? "—" : t.hommes}</td><td style={droite}>{t.type === "MARIAGE" ? "—" : t.femmes}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="petit" style={{ marginTop: 8 }}>
          Baptêmes : <strong>{bapteme.moins7}</strong> enfant(s) de moins de 7 ans, <strong>{bapteme.plus7}</strong> personne(s) de 7 ans et plus
          {bapteme.total - bapteme.moins7 - bapteme.plus7 > 0 ? `, ${bapteme.total - bapteme.moins7 - bapteme.plus7} sans date de naissance` : ""}.
        </p>

        <h3 style={{ margin: "20px 0 8px" }}>2. Catéchèse</h3>
        {anneesCate.map((ap) => {
          const l = inscriptions.filter((i) => i.groupe.anneePastorale === ap && i.statut !== "ABANDON");
          if (l.length === 0) return null;
          const abandons = inscriptions.filter((i) => i.groupe.anneePastorale === ap && i.statut === "ABANDON").length;
          const autres = l.filter((i) => !ANNEES_CATE.includes(i.groupe.niveau)).length;
          return (
            <div key={ap} style={{ marginBottom: 12 }}>
              <p style={{ margin: "4px 0" }}><strong>Année pastorale {ap}</strong> : {l.length} catéchumène(s) inscrit(s){abandons ? `, ${abandons} abandon(s)` : ""}.</p>
              <table>
                <thead><tr><th>Année</th>{CATEGORIES_CATE.map((c) => <th key={c} style={droite}>{LIBELLE_CATEGORIE_CATE[c]}s</th>)}<th style={droite}>Total</th></tr></thead>
                <tbody>
                  {ANNEES_CATE.map((niv) => {
                    const x = l.filter((i) => i.groupe.niveau === niv);
                    return <tr key={niv}><td>{niv}</td>{CATEGORIES_CATE.map((c) => <td key={c} style={droite}>{x.filter((i) => i.categorie === c).length}</td>)}<td style={droite}><strong>{x.length}</strong></td></tr>;
                  })}
                  {autres > 0 && <tr><td>Autres groupes</td>{CATEGORIES_CATE.map((c) => <td key={c} style={droite}>{l.filter((i) => !ANNEES_CATE.includes(i.groupe.niveau) && i.categorie === c).length}</td>)}<td style={droite}><strong>{autres}</strong></td></tr>}
                </tbody>
              </table>
              <p className="petit muted" style={{ margin: "6px 0 0" }}>
                Admis au sacrement : {l.filter((i) => i.statut === "ADMIS").length} · sacrement reçu : {l.filter((i) => i.statut === "SACREMENT_RECU").length}
                {l.some((i) => i.decision) ? ` · passent : ${l.filter((i) => i.decision === "PASSE").length} · redoublent : ${l.filter((i) => i.decision === "REDOUBLE").length}` : ""}
              </p>
            </div>
          );
        })}
        {inscriptions.length === 0 && <p className="muted">Aucune inscription en catéchèse pour cette période.</p>}

        <h3 style={{ margin: "20px 0 8px" }}>3. Vie de la communauté</h3>
        <table>
          <tbody>
            <tr><td>Familles recensées</td><td style={droite}>{n(nbFamilles)}</td></tr>
            <tr><td>Paroissiens recensés</td><td style={droite}>{n(nbParoissiens)}</td></tr>
            <tr><td>Comptes dans l&apos;application</td><td style={droite}>{n(nbComptes)}</td></tr>
            <tr><td>Communautés ecclésiales de base (CEB)</td><td style={droite}>{cebs}</td></tr>
            <tr><td>Mouvements, associations et chorales</td><td style={droite}>{mouvements} ({n(membres)} membres)</td></tr>
            <tr><td>Visites aux malades</td><td style={droite}>{visites.length}</td></tr>
            <tr><td className="muted">dont communions portées · onctions des malades · confessions</td><td style={droite} className="muted">{visites.filter((v) => v.communion).length} · {visites.filter((v) => v.onction).length} · {visites.filter((v) => v.confession).length}</td></tr>
            <tr><td>Intentions de messe reçues (offrande payée)</td><td style={droite}>{n(messesPayees)}</td></tr>
            <tr><td className="muted">dont messes marquées célébrées</td><td style={droite} className="muted">{n(messesCelebrees)}</td></tr>
            <tr><td>Extraits d&apos;actes délivrés</td><td style={droite}>{extraits}</td></tr>
          </tbody>
        </table>

        <h3 style={{ margin: "20px 0 8px" }}>4. Finances de l&apos;année</h3>
        <table>
          <thead><tr><th>Recettes</th><th style={droite}>Montant</th></tr></thead>
          <tbody>
            {b.recettes.filter((l) => l.montant > 0).map((l) => <tr key={l.rubrique.id}><td>{l.rubrique.nom}</td><td style={droite}>{fcfa(l.montant)}</td></tr>)}
            <tr><td><strong>Total des recettes</strong></td><td style={droite}><strong>{fcfa(b.totalRecettes)}</strong></td></tr>
            <tr><td><strong>Total des dépenses</strong></td><td style={droite}><strong>{fcfa(b.totalDepenses)}</strong></td></tr>
            <tr><td><strong>Résultat de l&apos;année</strong></td><td style={droite}><strong>{b.solde < 0 ? "− " : ""}{fcfa(Math.abs(b.solde))}</strong></td></tr>
            {b.totalDu > 0 && <tr><td>Part due au diocèse · déjà reversé</td><td style={droite}>{fcfa(b.totalDu)} · {fcfa(b.dejaReverse)}</td></tr>}
          </tbody>
        </table>
        <p className="petit muted sans-impression">Le détail mois par mois est dans <Link href="/admin/comptabilite/rapport">le rapport financier mensuel</Link>.</p>

        <h3 style={{ margin: "20px 0 8px" }}>5. Observations</h3>
        <div style={{ borderBottom: "1px solid var(--ligne)", height: 28 }} />
        <div style={{ borderBottom: "1px solid var(--ligne)", height: 28 }} />
        <div style={{ borderBottom: "1px solid var(--ligne)", height: 28 }} />

        <p className="petit muted" style={{ marginTop: 20 }}>Établi le {new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Africa/Abidjan" }).format(new Date())}.</p>
        <div className="rangee" style={{ justifyContent: "flex-end", marginTop: 16 }}>
          <div style={{ minHeight: 90, textAlign: "right" }}><strong>Le curé</strong><br /><span className="muted petit">Signature et cachet</span></div>
        </div>
      </article>
    </>
  );
}
