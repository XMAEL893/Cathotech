import Link from "next/link";
import { db, getParametres } from "@/lib/db";
import { enregistrerListesMariage } from "@/app/actions/mariages";
import { CLASSE_STATUT_MARIAGE, LIBELLE_STATUT_MARIAGE } from "@/lib/dossiers";
import { dateCourte } from "@/lib/format";
import { Message } from "@/components/Message";

export const metadata = { title: "Dossiers de mariage" };

export default async function Mariages({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string; vue?: string }> }) {
  const sp = await searchParams;
  const tous = sp.vue === "tous";
  const [p, dossiers] = await Promise.all([
    getParametres(),
    db.dossierMariage.findMany({
      where: tous ? {} : { statut: { notIn: ["CELEBRE", "ANNULE"] } },
      orderBy: [{ dateSouhaitee: { sort: "asc", nulls: "last" } }, { creeLe: "asc" }],
      take: 300,
    }),
  ]);
  return (
    <>
      <h1>Dossiers de mariage</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <nav className="onglets" aria-label="Filtrer" style={{ marginBottom: 16 }}>
        <Link href="/admin/mariages" aria-current={!tous ? "page" : undefined}>En cours</Link>
        <Link href="/admin/mariages?vue=tous" aria-current={tous ? "page" : undefined}>Tous</Link>
      </nav>
      <section className="carte">
        {dossiers.length === 0 && <p className="muted">Aucun dossier. Les fiancés ouvrent leur dossier depuis l&apos;application (« Préparer son mariage »).</p>}
        {dossiers.map((d) => (
          <Link key={d.id} href={`/admin/mariages/${d.id}`} className="ligne" style={{ textDecoration: "none", color: "inherit" }}>
            <div className="pile">
              <strong>{d.prenomsEpoux} {d.nomEpoux} &amp; {d.prenomsEpouse} {d.nomEpouse}</strong>
              <span className="muted petit">
                {d.reference} · {d.dateSouhaitee ? `le ${dateCourte(d.dateSouhaitee)}${d.heure ? ` à ${d.heure}` : ""}` : "date à fixer"} · pièces {d.piecesRecues.filter((x) => p.piecesMariage.includes(x)).length}/{p.piecesMariage.length} · étapes {d.etapesFaites.filter((x) => p.etapesMariage.includes(x)).length}/{p.etapesMariage.length}
              </span>
            </div>
            <span className={CLASSE_STATUT_MARIAGE[d.statut]}>{LIBELLE_STATUT_MARIAGE[d.statut]}</span>
          </Link>
        ))}
      </section>
      <section className="carte" style={{ marginTop: 20 }}>
        <details>
          <summary><strong>Modifier les pièces à fournir et les étapes</strong></summary>
          <form action={enregistrerListesMariage} className="formulaire" style={{ marginTop: 12 }}>
            <div className="grille">
              <label className="champ">Pièces à fournir (une par ligne)<textarea name="pieces" rows={9} defaultValue={p.piecesMariage.join("\n")} /></label>
              <label className="champ">Étapes de la préparation (une par ligne)<textarea name="etapes" rows={9} defaultValue={p.etapesMariage.join("\n")} /></label>
            </div>
            <button className="btn btn-second" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer</button>
          </form>
        </details>
      </section>
    </>
  );
}
