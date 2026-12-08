import { db } from "@/lib/db";
import { cleMois, moisEntre } from "@/lib/redevances";

const plusTard = (a: string, b: string) => (a > b ? a : b);
const plusTot = (a: string, b: string) => (a < b ? a : b);

/** Locations avec les mois dus (jusqu'au mois en cours ou au départ du locataire) et les mois payés. */
export async function situationLocations(where: { id?: string; utilisateurId?: string; enCours?: boolean } = {}) {
  const maintenant = cleMois();
  const locations = await db.location.findMany({
    where: {
      ...(where.id ? { id: where.id } : {}),
      ...(where.utilisateurId ? { utilisateurId: where.utilisateurId } : {}),
      ...(where.enCours ? { OR: [{ fin: null }, { fin: { gte: maintenant } }] } : {}),
    },
    include: { local: true, versements: { where: { statut: "PAYEE" }, orderBy: { payeLe: "desc" } } },
    orderBy: [{ local: { nom: "asc" } }, { debut: "desc" }],
  });
  return locations.map((l) => {
    const payes = new Set(l.versements.flatMap((v) => v.mois));
    const finDue = l.fin ? plusTot(l.fin, maintenant) : maintenant;
    const dus = l.debut <= finDue ? moisEntre(l.debut, finDue) : [];
    const retard = dus.filter((m) => !payes.has(m));
    const terminee = !!l.fin && l.fin < maintenant;
    return { ...l, payes, dus, retard, montantRetard: retard.length * l.loyer, terminee };
  });
}

/** Mois que l'on peut régler : retards, puis jusqu'à 12 mois d'avance (sans dépasser la fin du bail). */
export function moisPayablesLoyer(l: { debut: string; fin: string | null; payes: Set<string> }) {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() + 11);
  let fin = cleMois(d);
  if (l.fin) fin = plusTot(fin, l.fin);
  return moisEntre(l.debut, plusTard(fin, l.debut)).filter((m) => !l.payes.has(m) && m <= fin);
}

export async function nouveauNumeroLoyer() {
  const annee = new Date().getUTCFullYear();
  const n = await db.versementLoyer.count({ where: { numeroRecu: { startsWith: `RL-${annee}-` } } });
  return `RL-${annee}-${String(n + 1).padStart(4, "0")}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
}

/** Le 5 de chaque mois : rappel aux locataires (ayant un compte) qui ont des loyers impayés. */
export async function rappelerLoyers() {
  if (new Date().getUTCDate() !== 5) return 0;
  const { notifierUtilisateur } = await import("@/lib/notifications");
  const { fcfa } = await import("@/lib/format");
  const enRetard = (await situationLocations({ enCours: true })).filter((l) => l.retard.length && l.utilisateurId);
  for (const l of enRetard) {
    await notifierUtilisateur(l.utilisateurId, { titre: `Loyer : ${l.local.nom}`, corps: `${l.retard.length} mois à régler (${fcfa(l.montantRetard)}). Vous pouvez payer par Mobile Money dans l'application.`, url: "/loyer" });
  }
  return enRetard.length;
}

/** Rattache au compte les baux enregistrés avec le même numéro de téléphone. Renvoie le nombre de baux du compte. */
export async function lierLocationsAuCompte(u: { id: string; telephone: string }) {
  await db.location.updateMany({ where: { utilisateurId: null, telephone: u.telephone }, data: { utilisateurId: u.id } });
  return db.location.count({ where: { utilisateurId: u.id } });
}
