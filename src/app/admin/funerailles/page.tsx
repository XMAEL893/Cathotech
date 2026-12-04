import Link from "next/link";
import { db } from "@/lib/db";
import { CLASSE_STATUT_FUNERAILLES, LIBELLE_STATUT_FUNERAILLES } from "@/lib/dossiers";
import { dateCourte, heure } from "@/lib/format";

export const metadata = { title: "Funérailles" };

export default async function FuneraillesAdmin({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const sp = await searchParams;
  const tous = sp.vue === "tous";
  const dossiers = await db.dossierFunerailles.findMany({
    where: tous ? {} : { statut: { in: ["DEMANDE", "CONFIRMEES"] } },
    orderBy: tous ? { creeLe: "desc" } : [{ dateCelebration: { sort: "asc", nulls: "first" } }],
    take: 300,
  });
  return (
    <>
      <h1>Funérailles</h1>
      <nav className="onglets" aria-label="Filtrer" style={{ marginBottom: 16 }}>
        <Link href="/admin/funerailles" aria-current={!tous ? "page" : undefined}>À organiser</Link>
        <Link href="/admin/funerailles?vue=tous" aria-current={tous ? "page" : undefined}>Toutes</Link>
      </nav>
      <section className="carte">
        {dossiers.length === 0 && <p className="muted">Aucune demande. Les familles font la demande depuis l&apos;application (« Funérailles »).</p>}
        {dossiers.map((d) => (
          <Link key={d.id} href={`/admin/funerailles/${d.id}`} className="ligne" style={{ textDecoration: "none", color: "inherit" }}>
            <div className="pile">
              <strong>{d.prenomsDefunt} {d.nomDefunt}{d.age ? `, ${d.age} ans` : ""}</strong>
              <span className="muted petit">
                {d.reference} · {d.dateCelebration ? `obsèques le ${dateCourte(d.dateCelebration)} à ${heure(d.dateCelebration)}` : "date à fixer"} · contact : {d.contactNom} ({d.contactTel})
              </span>
            </div>
            <span className={CLASSE_STATUT_FUNERAILLES[d.statut]}>{LIBELLE_STATUT_FUNERAILLES[d.statut]}</span>
          </Link>
        ))}
      </section>
    </>
  );
}
