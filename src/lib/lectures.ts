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
    // Numéros de versets des psaumes (<span class="verse_number">) : en exposant.
    .replace(/<span[^>]*class\s*=\s*["'][^"']*verse_number[^"']*["'][^>]*>([\s\S]*?)<\/span>\s*/gi, "<sup>$1</sup>")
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

type InfosAelf = { jour_liturgique_nom?: string; ligne1?: string; couleur?: string };

async function lireAelf<T>(chemin: string): Promise<(T & { informations?: InfosAelf }) | null> {
  try {
    const rep = await fetch(`${API}/v1/${chemin}`, {
      headers: { accept: "application/json" },
      next: { revalidate: 43200 },
      signal: AbortSignal.timeout(8000),
    });
    if (!rep.ok) return null;
    return (await rep.json()) as T & { informations?: InfosAelf };
  } catch {
    return null;
  }
}

function enteteJour(info: InfosAelf | undefined) {
  const ligne = texte(info?.ligne1) ?? texte(info?.jour_liturgique_nom);
  return {
    nomJour: ligne?.replace(/^./, (c) => c.toUpperCase()),
    couleur: COULEURS_AELF[(info?.couleur ?? "").toLowerCase()],
  };
}

export async function lecturesDuJour(date: string): Promise<LecturesDuJour | null> {
  const json = await lireAelf<{ messes?: { nom?: string; lectures?: LectureAelf[] }[] }>(`messes/${date}/${ZONE}`);
  if (!json) return null;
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
  return { ...enteteJour(json.informations), messes };
}

/* ---------- Liturgie des Heures ---------- */

export const OFFICES = [
  { cle: "lectures", libelle: "Office des lectures" },
  { cle: "laudes", libelle: "Laudes" },
  { cle: "tierce", libelle: "Tierce" },
  { cle: "sexte", libelle: "Sexte" },
  { cle: "none", libelle: "None" },
  { cle: "vepres", libelle: "Vêpres" },
  { cle: "complies", libelle: "Complies" },
] as const;
export type CleOffice = (typeof OFFICES)[number]["cle"];

/** Partie d'un office : une antienne ou un répons (court, en retrait) ou un texte complet. */
export type PartieOffice = {
  cle: string;
  genre: "antienne" | "repons" | "texte";
  rubrique: string;
  titre?: string;
  reference?: string;
  auteur?: string;
  html: string;
};

export type Office = { nomJour?: string; couleur?: Couleur; parties: PartieOffice[] };

const PARTIES: Record<string, string> = {
  introduction: "Introduction",
  psaume_invitatoire: "Psaume invitatoire",
  hymne: "Hymne",
  pericope: "Parole de Dieu",
  lecture: "Lecture",
  texte_patristique: "Lecture patristique",
  te_deum: "Te Deum",
  cantique_zacharie: "Cantique de Zacharie",
  cantique_mariale: "Cantique de Marie",
  cantique_symeon: "Cantique de Syméon",
  intercession: "Intercession",
  notre_pere: "Notre Père",
  oraison: "Oraison",
  benediction: "Bénédiction",
  hymne_mariale: "Antienne à la Vierge Marie",
};

function libellePartie(cle: string) {
  if (PARTIES[cle]) return PARTIES[cle];
  if (/^psaume_\d+$/.test(cle)) return "Psaume";
  if (/^cantique/.test(cle)) return "Cantique";
  return cle.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

type ValeurOffice = string | null | unknown[] | { titre?: string; reference?: string; ref?: string; texte?: string; contenu?: string; auteur?: string; editeur?: string };

export async function officeDuJour(office: CleOffice, date: string): Promise<Office | null> {
  const json = await lireAelf<Record<string, Record<string, ValeurOffice>>>(`${office}/${date}/${ZONE}`);
  const corps = json?.[office];
  if (!json || !corps || typeof corps !== "object") return null;
  const titrePatristique = typeof corps.titre_patristique === "string" ? texte(corps.titre_patristique) : undefined;
  const parties: PartieOffice[] = [];
  for (const [cle, v] of Object.entries(corps)) {
    if (cle === "titre_patristique" || v == null || Array.isArray(v)) continue;
    if (typeof v === "string") {
      const html = nettoyerHtml(v);
      if (!texte(html)) continue;
      if (cle.startsWith("antienne")) parties.push({ cle, genre: "antienne", rubrique: "Antienne", html });
      else if (cle.startsWith("repons") || cle.startsWith("verset"))
        // AELF écrit parfois déjà « R/ » en tête : on ne le répète pas.
        parties.push({ cle, genre: "repons", rubrique: cle.startsWith("verset") ? "Verset" : "Répons", html: html.replace(/^(<p>)?\s*[RV]\/\s*/, "$1") });
      else parties.push({ cle, genre: "texte", rubrique: libellePartie(cle), titre: cle === "texte_patristique" ? titrePatristique : undefined, html });
    } else if (typeof v === "object") {
      const html = nettoyerHtml(v.texte ?? v.contenu);
      if (!texte(html)) continue;
      const rubriqueP = libellePartie(cle);
      const titre = texte(v.titre);
      const reference = texte(v.reference ?? v.ref);
      parties.push({
        cle,
        genre: "texte",
        rubrique: rubriqueP,
        titre: titre && titre.toLowerCase() !== rubriqueP.toLowerCase() ? titre : undefined,
        reference: reference && /^psaume/.test(cle) && /^\d/.test(reference) ? `Ps ${reference}` : reference,
        auteur: [texte(v.auteur), texte(v.editeur)].filter(Boolean).join(" · ") || undefined,
        html,
      });
    }
  }
  if (!parties.length) return null;
  return { ...enteteJour(json.informations), parties };
}
