import Link from "next/link";
import { db } from "@/lib/db";
import { anneePastorale } from "@/lib/catechese";
import { BoutonImprimer } from "@/components/BoutonImprimer";

export const metadata = { title: "Catéchistes" };

export default async function Catechistes({ searchParams }: { searchParams: Promise<{ annee?: string }> }) {
  const annee = (await searchParams).annee || anneePastorale();
  const [comptes, groupes] = await Promise.all([
    db.utilisateur.findMany({
      where: { OR: [{ roles: { has: "CATECHISTE" } }, { groupesCatechese: { some: {} } }] },
      include: { groupesCatechese: { where: { anneePastorale: annee }, include: { _count: { select: { inscriptions: { where: { statut: { not: "ABANDON" } } } } } } } },
      orderBy: [{ nom: "asc" }, { prenoms: "asc" }],
    }),
    db.groupeCatechese.findMany({
      where: { anneePastorale: annee },
      include: { comptesCatechistes: true, _count: { select: { inscriptions: { where: { statut: { not: "ABANDON" } } } } } },
      orderBy: [{ niveau: "asc" }, { nom: "asc" }],
    }),
  ]);
  return (
    <>
      <div className="rangee sans-impression" style={{ justifyContent: "space-between" }}>
        <Link href={`/admin/catechese?annee=${annee}`}>← Catéchèse {annee}</Link>
        <BoutonImprimer libelle="Imprimer" />
      </div>
      <h1>Catéchistes {annee}</h1>
      <p className="muted sans-impression">Les catéchistes avec un compte se rattachent à leurs groupes dans Paramètres → Comptes et rôles. Ils font alors eux-mêmes le suivi de leurs groupes depuis leur téléphone.</p>

      <h2>Catéchistes avec un compte ({comptes.length})</h2>
      <div className="tableau-boite">
        <table>
          <thead><tr><th>Nom et prénoms</th><th>Téléphone</th><th>Groupes {annee}</th><th>Enfants suivis</th></tr></thead>
          <tbody>
            {comptes.length === 0 && <tr><td colSpan={4} className="muted">Aucun catéchiste n&apos;a encore de compte.</td></tr>}
            {comptes.map((c) => (
              <tr key={c.id}>
                <td style={{ fontWeight: 600 }}>{c.prenoms} {c.nom}</td>
                <td><a href={`tel:${c.telephone}`}>{c.telephone}</a></td>
                <td>{c.groupesCatechese.map((g) => <Link key={g.id} href={`/admin/catechese/${g.id}`} style={{ display: "block" }}>{g.nom} · {g.niveau}</Link>)}{c.groupesCatechese.length === 0 && <span className="muted">Aucun groupe cette année</span>}</td>
                <td>{c.groupesCatechese.reduce((s, g) => s + g._count.inscriptions, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Groupes et leurs catéchistes</h2>
      <div className="tableau-boite">
        <table>
          <thead><tr><th>Groupe</th><th>Année</th><th>Catéchiste(s)</th><th>Jour et lieu</th><th>Inscrits</th></tr></thead>
          <tbody>
            {groupes.length === 0 && <tr><td colSpan={5} className="muted">Aucun groupe pour {annee}.</td></tr>}
            {groupes.map((g) => {
              const noms = [...g.comptesCatechistes.map((c) => `${c.prenoms} ${c.nom}`), ...(g.catechistes ? [g.catechistes] : [])];
              return (
                <tr key={g.id}>
                  <td style={{ fontWeight: 600 }}><Link href={`/admin/catechese/${g.id}`} style={{ color: "inherit" }}>{g.nom}</Link></td>
                  <td>{g.niveau}</td>
                  <td>{noms.length ? Array.from(new Set(noms)).join(", ") : <span className="pill pill-attente">À nommer</span>}</td>
                  <td className="petit">{[g.horaire, g.lieu].filter(Boolean).join(" · ") || "—"}</td>
                  <td>{g._count.inscriptions}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
