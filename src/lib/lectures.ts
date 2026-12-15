import "server-only";
import type { Couleur } from "@/lib/liturgie";

/**
 * Lectures de la messe du jour, en français (traduction liturgique officielle),
 * lues sur le service public de l'AELF (api.aelf.org). Gardées en cache 12 heures.
 */

const API = process.env.AELF_API_URL || "https://api.aelf.org";
const ZONE = "romain";

export type Lecture = {
  type: string;
  rubrique: string;
  titre?: string;
  reference?: string;
  intro?: string;
  refrain?: string;
  acclamation?: string;
  referenceAcclamation?: string;
  html: string;
};

export type Messe = { nom: string; lectures: Lecture[] };

export type LecturesDuJour = {
  nomJour?: string;
  couleur?: Couleur;
  messes: Messe[];
};

const RUBRIQUES: Record<string, string> = {
  lecture_1: "Première lecture",
  lecture_2: "Deuxième lecture",
  lecture_3: "Troisième lecture",
  lecture_4: "Quatrième lecture",
  lecture_5: "Cinquième lecture",
  lecture_6: "Sixième lecture",
  lecture_7: "Septième lecture",
  psaume: "Psaume",
  cantique: "Cantique",
  sequence: "Séquence",
  epitre: "Épître",
  evangile: "Évangile",
};

function rubrique(type: string) {
  if (RUBRIQUES[type]) return RUBRIQUES[type];
  const psaume = /^psaume_?(\d+)$/.exec(type);
  if (psaume) return "Psaume";
  return type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

const COULEURS_AELF: Record<string, Couleur> = { vert: "VERT", violet: "VIOLET", blanc: "BLANC", rouge: "ROUGE", rose: "ROSE" };

/** Ne garde que la mise en forme simple du texte (paragraphes, retours à la ligne, gras, italique). */
export function nettoyerHtml(html: string | undefined | null): string {
  if (!html) return "";
  return html
    .replace(/<(script|style|iframe|object|embed|noscript)[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\s*(\/?)\s*([a-z0-9]+)[^>]*?(\/?)\s*>/gi, (_, fin: string, tag: string) => {
      const t = tag.toLowerCase();
      if (t === "br") return "<br>";
      if (["p", "strong", "b", "em", "i", "sup", "u", "blockquote"].includes(t)) return `<${fin}${t}>`;
      if (t === "font" || t === "span") return fin ? "</span>" : "<span>";
      return "";
    })
    .trim();
}

/** Texte simple (pour un titre ou une référence) : enlève toute balise. */
function texte(s: unknown): string | undefined {
  if (typeof s !== "string") return undefined;
  const t = s.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  return t || undefined;
}

type LectureAelf = {
  type?: string;
  titre?: string;
  contenu?: string;
  ref?: string;
  intro_lue?: string;
  refrain_psalmique?: string;
  verset_evangile?: string;
  ref_verset?: string;
};

export async function lecturesDuJour(date: string): Promise<LecturesDuJour | null> {
  try {
    const rep = await fetch(`${API}/v1/messes/${date}/${ZONE}`, {
      headers: { accept: "application/json" },
      next: { revalidate: 43200 },
      signal: AbortSignal.timeout(8000),
    });
    if (!rep.ok) return null;
    const json = (await rep.json()) as {
      informations?: { jour_liturgique_nom?: string; ligne1?: string; couleur?: string };
      messes?: { nom?: string; lectures?: LectureAelf[] }[];
    };
    const messes: Messe[] = (json.messes ?? [])
      .map((m) => ({
        nom: texte(m.nom) ?? "Messe",
        lectures: (m.lectures ?? []).map((l) => ({
          type: l.type ?? "",
          rubrique: rubrique(l.type ?? ""),
          titre: texte(l.titre),
          reference: texte(l.ref),
          intro: texte(l.intro_lue),
          refrain: nettoyerHtml(l.refrain_psalmique) || undefined,
          acclamation: nettoyerHtml(l.verset_evangile) || undefined,
          referenceAcclamation: texte(l.ref_verset),
          html: nettoyerHtml(l.contenu),
        })),
      }))
      .filter((m) => m.lectures.length);
    if (!messes.length) return null;
    const info = json.informations ?? {};
    return {
      nomJour: texte(info.ligne1) ?? texte(info.jour_liturgique_nom),
      couleur: COULEURS_AELF[(info.couleur ?? "").toLowerCase()],
      messes,
    };
  } catch {
    return null;
  }
}
