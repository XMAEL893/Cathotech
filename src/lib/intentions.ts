import type { NatureIntention } from "@prisma/client";

/** Natures d'intention, dans l'ordre de lecture à l'ambon. */
export const NATURES: { nature: NatureIntention; choix: string; titre: string }[] = [
  { nature: "DEFUNTS", choix: "Pour un défunt (repos de l'âme)", titre: "Pour nos défunts" },
  { nature: "ACTION_DE_GRACE", choix: "Action de grâce (remerciement)", titre: "En action de grâce" },
  { nature: "MALADES", choix: "Pour un malade ou une personne éprouvée", titre: "Pour les malades et les personnes éprouvées" },
  { nature: "PARTICULIERE", choix: "Autre intention (famille, travail, examens…)", titre: "Aux intentions particulières" },
];

export const estNature = (v: string): v is NatureIntention => NATURES.some((n) => n.nature === v);

const sansAccents = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Pour les anciennes demandes sans nature : on la devine d'après le texte. */
export function devinerNature(intention: string): NatureIntention {
  const t = sansAccents(intention);
  if (/\b(defunt|repos de l|ame de|ames du purgatoire|feue? |decede|deces|inhum|anniversaire de (la )?mort|en memoire|requiem|rip\b)/.test(t) || /(^|\s)\+\s*\w/.test(t)) return "DEFUNTS";
  if (/\b(action de grace|actions de grace|merci|remerci|reconnaissance|gratitude)/.test(t)) return "ACTION_DE_GRACE";
  if (/\b(malade|maladie|guerison|sante|hopital|operation|convalescen|souffr)/.test(t)) return "MALADES";
  return "PARTICULIERE";
}

/** « 9h », « 09:30 », « 9 h 30 », « 18H » → « 9h », « 9h30 », « 18h ». Texte libre gardé tel quel sinon. */
export function normaliserHeure(h?: string | null): string | null {
  if (!h) return null;
  const m = h.trim().toLowerCase().match(/^(\d{1,2})\s*(?:h|:|heures?)\s*(\d{2})?\s*(?:mn|min)?$/);
  if (!m) return h.trim() || null;
  const hh = Number(m[1]);
  const mm = m[2] && m[2] !== "00" ? m[2] : "";
  return `${hh}h${mm}`;
}

/** Minutes depuis minuit, pour trier les messes ; texte libre à la fin. */
export function minutesHeure(h: string) {
  const m = h.match(/^(\d{1,2})h(\d{2})?$/);
  return m ? Number(m[1]) * 60 + Number(m[2] ?? 0) : 24 * 60;
}
