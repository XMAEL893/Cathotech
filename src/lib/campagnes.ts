import { db } from "@/lib/db";

/** Campagnes avec la somme déjà reçue (dons payés) et le nombre de donateurs. */
export async function campagnesAvecTotaux(where: { active?: boolean } = {}) {
  const [campagnes, totaux] = await Promise.all([
    db.campagne.findMany({ where, orderBy: [{ active: "desc" }, { creeLe: "desc" }] }),
    db.contribution.groupBy({ by: ["campagneId"], where: { campagneId: { not: null }, statut: "PAYEE" }, _sum: { montant: true }, _count: true }),
  ]);
  return campagnes.map((c) => {
    const t = totaux.find((x) => x.campagneId === c.id);
    const recu = t?._sum.montant ?? 0;
    return { ...c, recu, dons: t?._count ?? 0, pourcent: c.objectif > 0 ? Math.min(100, Math.round((recu * 100) / c.objectif)) : null };
  });
}
