import Link from "next/link";
import { db } from "@/lib/db";
import { dateCourte, dateLongue, jourUtc, LIBELLE_TOUR } from "@/lib/format";
import type { TypeTour } from "@prisma/client";

export const metadata = { title: "Plannings" };
export const dynamic = "force-dynamic";

const VUES = { nettoyage: "NETTOYAGE", repas: "REPAS_PRETRES" } as const;

export default async function Plannings({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue = "nettoyage" } = await searchParams;
  const aujourdhui = jourUtc();
  const dans45 = new Date(aujourdhui.getTime() + 45 * 86400000);
  const estMouvements = vue === "mouvements";
  const type: TypeTour = VUES[vue as keyof typeof VUES] ?? "NETTOYAGE";

  const [tours, activites, p] = await Promise.all([
    estMouvements ? [] : db.tourPlanning.findMany({ where: { type, date: { gte: aujourdhui, lt: dans45 } }, include: { ceb: true }, orderBy: { date: "asc" } }),
    estMouvements ? db.activiteMouvement.findMany({ where: { date: { gte: aujourdhui } }, include: { mouvement: true }, orderBy: { date: "asc" }, take: 40 }) : [],
    db.parametres.findUnique({ where: { id: 1 } }),
  ]);

  return (
    <main className="page page-etroite">
      <h1>Plannings</h1>
      <nav className="onglets" aria-label="Type de planning">
        <Link href="/plannings?vue=nettoyage" aria-current={vue === "nettoyage" ? "page" : undefined}>Nettoyage</Link>
        <Link href="/plannings?vue=repas" aria-current={vue === "repas" ? "page" : undefined}>Repas des prêtres</Link>
        <Link href="/plannings?vue=mouvements" aria-current={estMouvements ? "page" : undefined}>Mouvements</Link>
      </nav>
      <section className="carte">
        {!estMouvements && tours.length === 0 && <p className="muted">Aucun tour planifié pour les prochaines semaines.</p>}
        {tours.map((t) => (
          <div className="ligne" key={t.id}>
            <div className="pile">
              <strong>{t.ceb.nom}</strong>
              <span className="muted petit">{t.note ?? (t.type === "REPAS_PRETRES" ? p?.repasDetail : LIBELLE_TOUR[t.type])}</span>
            </div>
            <span style={{ whiteSpace: "nowrap", fontWeight: 500 }}>{dateCourte(t.date)}</span>
          </div>
        ))}
        {estMouvements && activites.length === 0 && <p className="muted">Aucune activité annoncée.</p>}
        {activites.map((a) => (
          <div className="ligne" key={a.id}>
            <div className="pile">
              <strong>{a.mouvement.nom}</strong>
              <span className="muted petit">{a.titre}{a.lieu ? ` · ${a.lieu}` : ""}</span>
            </div>
            <span style={{ whiteSpace: "nowrap", fontWeight: 500 }}>{dateLongue(a.date)}</span>
          </div>
        ))}
      </section>
    </main>
  );
}
