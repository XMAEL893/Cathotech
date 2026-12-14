import type { RencontreMouvement } from "@prisma/client";

export const JOURS_SEMAINE = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
/** Ordre d'affichage : du lundi au dimanche. */
export const ORDRE_JOURS = [1, 2, 3, 4, 5, 6, 0];
export const LIBELLE_SEMAINE: Record<number, string> = { 1: "1er", 2: "2e", 3: "3e", 4: "4e", 5: "dernier" };

type Rencontre = Pick<RencontreMouvement, "jour" | "semaine" | "heure">;

/** « Chaque mardi à 18h00 », « 1er dimanche du mois à 15h00 ». */
export function libelleRencontre(r: Rencontre) {
  const h = r.heure.replace(":", "h");
  const jour = JOURS_SEMAINE[r.jour];
  return r.semaine ? `Le ${LIBELLE_SEMAINE[r.semaine]} ${jour} du mois à ${h}` : `Chaque ${jour} à ${h}`;
}

/** Tri : jour de la semaine (lundi d'abord), puis heure. */
export const trierRencontres = <T extends Rencontre>(rs: T[]) =>
  [...rs].sort((a, b) => ORDRE_JOURS.indexOf(a.jour) - ORDRE_JOURS.indexOf(b.jour) || a.heure.localeCompare(b.heure));

function tombeCeJour(r: Rencontre, d: Date) {
  if (d.getUTCDay() !== r.jour) return false;
  if (!r.semaine) return true;
  const rang = Math.ceil(d.getUTCDate() / 7);
  if (r.semaine === 5) return new Date(d.getTime() + 7 * 86400000).getUTCMonth() !== d.getUTCMonth();
  return rang === r.semaine;
}

/** Les rencontres habituelles qui tombent entre debut (inclus) et fin (exclu), datées à leur heure (heure d'Abidjan = UTC). */
export function occurrences<T extends Rencontre>(rencontres: T[], debut: Date, fin: Date) {
  const res: (T & { date: Date; cle: string })[] = [];
  const j0 = Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth(), debut.getUTCDate());
  for (let t = j0; t < fin.getTime(); t += 86400000) {
    const d = new Date(t);
    for (const r of rencontres) {
      if (!tombeCeJour(r, d)) continue;
      const [h, m] = r.heure.split(":").map(Number);
      const date = new Date(t + ((h || 0) * 60 + (m || 0)) * 60000);
      if (date < debut || date >= fin) continue;
      res.push({ ...r, date, cle: `${"id" in r ? String(r.id) : ""}-${t}` });
    }
  }
  return res.sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** Retire les rencontres habituelles déjà notées comme activité (compte rendu) à la même heure. */
export function sansDoublon<T extends { mouvementId: string; date: Date }>(occ: T[], activites: { mouvementId: string; date: Date }[]) {
  const deja = new Set(activites.map((a) => `${a.mouvementId}-${a.date.getTime()}`));
  return occ.filter((o) => !deja.has(`${o.mouvementId}-${o.date.getTime()}`));
}
