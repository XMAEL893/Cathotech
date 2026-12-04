import Link from "next/link";
import { ANNEES_CATE, LIBELLE_STATUT_CATE } from "@/lib/catechese";
import { age, listeCatechumenes } from "@/lib/listeCatechese";
import { dateNumerique } from "@/lib/format";
import { BoutonImprimer } from "@/components/BoutonImprimer";

export const metadata = { title: "Liste des catéchumènes" };

export default async function ListeCatechumenes({ searchParams }: { searchParams: Promise<{ annee?: string; niveau?: string; q?: string; abandons?: string }> }) {
  const sp = await searchParams;
  const { annee, liste } = await listeCatechumenes(sp);
  const lien = (extra: Record<string, string | undefined>) =>
    "?" + new URLSearchParams(Object.entries({ annee, niveau: sp.niveau, q: sp.q, abandons: sp.abandons, ...extra }).filter(([, v]) => v) as [string, string][]).toString();
  const niveaux = [{ v: undefined, l: "Toutes" }, ...ANNEES_CATE.map((l, i) => ({ v: String(i + 1), l })), { v: "autres", l: "Autres groupes" }];
  const titreNiveau = niveaux.find((n) => n.v === sp.niveau)?.l ?? "Toutes";

  return (
    <>
      <div className="rangee sans-impression" style={{ justifyContent: "space-between" }}>
        <Link href={`/admin/catechese?annee=${annee}`}>← Catéchèse {annee}</Link>
        <div className="rangee">
          <a className="btn btn-second btn-petit" href={`/admin/catechese/liste/export${lien({})}`}>Télécharger (Excel)</a>
          <BoutonImprimer libelle="Imprimer la liste" />
        </div>
      </div>
      <h1>Catéchumènes {annee}{sp.niveau ? ` · ${titreNiveau}` : ""} ({liste.length})</h1>
      <nav className="onglets sans-impression" aria-label="Année de catéchèse">
        {niveaux.map((n) => <Link key={n.l} href={lien({ niveau: n.v ?? "" })} aria-current={sp.niveau === n.v ? "page" : undefined}>{n.l}</Link>)}
      </nav>
      <form className="form-ligne sans-impression" method="get" style={{ maxWidth: 720 }}>
        <input type="hidden" name="annee" value={annee} />
        {sp.niveau && <input type="hidden" name="niveau" value={sp.niveau} />}
        <label className="champ">Rechercher (nom, parent, téléphone)<input name="q" defaultValue={sp.q ?? ""} /></label>
        <label className="choix" style={{ flex: "0 0 auto" }}><input type="checkbox" name="abandons" value="1" defaultChecked={!!sp.abandons} />Avec les abandons</label>
        <button className="btn btn-petit" type="submit">Filtrer</button>
      </form>
      <div className="tableau-boite">
        <table>
          <thead><tr><th>#</th><th>Nom et prénoms</th><th>Âge</th><th>Année</th><th>Groupe</th><th>Parent · téléphone</th><th>Baptisé(e)</th><th>Statut</th><th>Fin d&apos;année</th></tr></thead>
          <tbody>
            {liste.length === 0 && <tr><td colSpan={9} className="muted">Aucun catéchumène.</td></tr>}
            {liste.map((i, k) => (
              <tr key={i.id}>
                <td className="muted">{k + 1}</td>
                <td style={{ fontWeight: 600 }}><Link href={`/admin/catechese/${i.groupeId}`} style={{ color: "inherit", textDecoration: "none" }}>{i.nom} {i.prenoms}</Link></td>
                <td>{age(i.dateNaissance) ?? "—"}{i.dateNaissance && <span className="muted petit"> ({dateNumerique(i.dateNaissance)})</span>}</td>
                <td>{i.groupe.niveau}</td>
                <td>{i.groupe.nom}</td>
                <td className="petit">{[i.parent, i.telephone].filter(Boolean).join(" · ") || "—"}</td>
                <td>{i.baptise ? "Oui" : "Non"}</td>
                <td>{LIBELLE_STATUT_CATE[i.statut]}</td>
                <td>{i.decision === "PASSE" ? "Passe" : i.decision === "REDOUBLE" ? "Redouble" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
