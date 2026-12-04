import { db } from "@/lib/db";
import { MOIS } from "@/lib/format";

export const TYPES_GROUPE = ["Mouvement", "Association", "Chorale", "Groupe de prière", "Service d'Église", "Autre"];

/** « 2026-12 » pour la date donnée (heure d'Abidjan = UTC). */
export const cleMois = (d = new Date()) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
export const libelleMois = (cle: string) => {
  const [a, m] = cle.split("-").map(Number);
  return `${MOIS[m - 1]} ${a}`;
};

/** Liste des mois de « depuis » à « jusqu'à » inclus. */
export function moisEntre(depuis: string, jusqua: string) {
  const r: string[] = [];
  let [a, m] = depuis.split("-").map(Number);
  const [fa, fm] = jusqua.split("-").map(Number);
  while (a < fa || (a === fa && m <= fm)) {
    r.push(`${a}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) { m = 1; a++; }
    if (r.length > 240) break;
  }
  return r;
}

export type SituationMouvement = { dus: string[]; payes: Set<string>; retard: string[]; montantRetard: number };

/** Mois dus depuis le début de la contribution jusqu'au mois en cours, et ceux qui sont payés. */
export async function situationMouvements(ids?: string[]) {
  const [mouvements, versements] = await Promise.all([
    db.mouvement.findMany({ where: ids ? { id: { in: ids } } : { actif: true }, orderBy: [{ type: "asc" }, { nom: "asc" }] }),
    db.versementMouvement.findMany({ where: { statut: "PAYEE", ...(ids ? { mouvementId: { in: ids } } : {}) }, select: { mouvementId: true, mois: true } }),
  ]);
  const maintenant = cleMois();
  return mouvements.map((m) => {
    const payes = new Set(versements.filter((v) => v.mouvementId === m.id).flatMap((v) => v.mois));
    const dus = m.redevance > 0 && m.redevanceDepuis ? moisEntre(m.redevanceDepuis, maintenant) : [];
    const retard = dus.filter((x) => !payes.has(x));
    return { ...m, dus, payes, retard, montantRetard: retard.length * m.redevance };
  });
}

/** Mois que l'on peut payer : les mois en retard puis jusqu'à 12 mois d'avance. */
export function moisPayables(s: { redevanceDepuis: string | null; redevance: number; payes: Set<string> }) {
  if (!s.redevance || !s.redevanceDepuis) return [];
  const fin = new Date();
  fin.setUTCMonth(fin.getUTCMonth() + 11);
  return moisEntre(s.redevanceDepuis, cleMois(fin)).filter((x) => !s.payes.has(x));
}

export async function nouveauNumeroVersement() {
  const annee = new Date().getUTCFullYear();
  const n = await db.versementMouvement.count({ where: { numeroRecu: { startsWith: `RM-${annee}-` } } });
  return `RM-${annee}-${String(n + 1).padStart(4, "0")}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
}

/** Le 5 de chaque mois : rappel aux responsables des groupes qui ont des mois en retard. */
export async function rappelerRedevances() {
  if (new Date().getUTCDate() !== 5) return 0;
  const { notifierUtilisateur } = await import("@/lib/notifications");
  const { fcfa } = await import("@/lib/format");
  const groupes = (await situationMouvements()).filter((g) => g.retard.length > 0);
  let n = 0;
  for (const g of groupes) {
    const resp = await db.utilisateur.findMany({ where: { mouvementsGeres: { some: { id: g.id } } }, select: { id: true } });
    for (const r of resp) {
      await notifierUtilisateur(r.id, { titre: `${g.nom} : contribution à la paroisse`, corps: `${g.retard.length} mois à régler (${fcfa(g.montantRetard)}). Vous pouvez payer depuis la page du groupe.`, url: `/mouvements/${g.id}#contribution` });
      n++;
    }
  }
  return n;
}
