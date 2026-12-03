import { db } from "@/lib/db";
import type { StatutReservation } from "@prisma/client";

export const LIBELLE_STATUT_RESA: Record<StatutReservation, string> = {
  EN_ATTENTE: "En attente",
  CONFIRMEE: "Confirmée",
  REFUSEE: "Refusée",
  ANNULEE: "Annulée",
};

/** Construit le début et la fin à partir d'un jour (AAAA-MM-JJ) et de deux heures (HH:MM). Abidjan = UTC. */
export function plageHoraire(jour: string, de: string, a: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour) || !/^\d{2}:\d{2}$/.test(de) || !/^\d{2}:\d{2}$/.test(a)) return null;
  const debut = new Date(`${jour}T${de}:00Z`);
  const fin = new Date(`${jour}T${a}:00Z`);
  if (isNaN(debut.getTime()) || fin <= debut) return null;
  return { debut, fin };
}

/**
 * Nombre d'unités encore libres sur le créneau, en ne comptant que les réservations confirmées.
 * Pour une salle (quantité 1), 0 signifie qu'elle est déjà prise.
 */
export async function unitesLibres(ressourceId: string, debut: Date, fin: Date, sauf?: string) {
  const r = await db.ressource.findUnique({ where: { id: ressourceId } });
  if (!r) return 0;
  const prises = await db.reservation.findMany({
    where: { ressourceId, statut: "CONFIRMEE", debut: { lt: fin }, fin: { gt: debut }, ...(sauf ? { id: { not: sauf } } : {}) },
    select: { debut: true, fin: true, quantite: true },
  });
  // Pic d'occupation : on teste chaque instant où une réservation commence.
  const instants = [debut, ...prises.map((p) => p.debut).filter((d) => d > debut)];
  const pic = Math.max(0, ...instants.map((t) => prises.filter((p) => p.debut <= t && p.fin > t).reduce((s, p) => s + p.quantite, 0)));
  return Math.max(0, r.quantite - pic);
}
