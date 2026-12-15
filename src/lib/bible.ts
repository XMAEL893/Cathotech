import "server-only";

/**
 * Bible de la traduction officielle liturgique (AELF), lue chapitre par chapitre sur aelf.org
 * et gardée en cache une semaine. L'AELF ne propose pas la Bible dans son API publique.
 */

const SITE = process.env.AELF_SITE_URL || "https://www.aelf.org";

export type Livre = { code: string; nom: string; premier?: string };
export type Groupe = { titre: string; livres: Livre[] };

const L = (code: string, nom: string, premier?: string): Livre => ({ code, nom, premier });

export const ANCIEN_TESTAMENT: Groupe[] = [
  { titre: "Pentateuque", livres: [L("Gn", "Genèse"), L("Ex", "Exode"), L("Lv", "Lévitique"), L("Nb", "Nombres"), L("Dt", "Deutéronome")] },
  {
    titre: "Livres historiques",
    livres: [
      L("Jos", "Josué"), L("Jg", "Juges"), L("Rt", "Ruth"), L("1S", "1 Samuel"), L("2S", "2 Samuel"), L("1R", "1 Rois"), L("2R", "2 Rois"),
      L("1Ch", "1 Chroniques"), L("2Ch", "2 Chroniques"), L("Esd", "Esdras"), L("Ne", "Néhémie"), L("Tb", "Tobie"), L("Jdt", "Judith"),
      L("Est", "Esther", "0"), L("1M", "1 Martyrs d'Israël"), L("2M", "2 Martyrs d'Israël"),
    ],
  },
  { titre: "Livres sapientiaux", livres: [L("Jb", "Job"), L("Pr", "Proverbes"), L("Qo", "Qohèleth"), L("Ct", "Cantique des cantiques"), L("Sg", "Sagesse"), L("Si", "Ben Sira", "0")] },
  {
    titre: "Prophètes",
    livres: [
      L("Is", "Isaïe"), L("Jr", "Jérémie"), L("Lm", "Lamentations"), L("Ba", "Baruch"), L("Ez", "Ézékiel"), L("Dn", "Daniel"),
      L("Os", "Osée"), L("Jl", "Joël"), L("Am", "Amos"), L("Ab", "Abdias", "0"), L("Jon", "Jonas"), L("Mi", "Michée"), L("Na", "Nahoum"),
      L("Ha", "Habacuc"), L("So", "Sophonie"), L("Ag", "Aggée"), L("Za", "Zacharie"), L("Ml", "Malachie"),
    ],
  },
];

export const NOUVEAU_TESTAMENT: Groupe[] = [
  { titre: "Évangiles", livres: [L("Mt", "Matthieu"), L("Mc", "Marc"), L("Lc", "Luc"), L("Jn", "Jean")] },
  { titre: "Actes des Apôtres", livres: [L("Ac", "Actes des Apôtres")] },
  {
    titre: "Lettres de saint Paul",
    livres: [
      L("Rm", "Romains"), L("1Co", "1 Corinthiens"), L("2Co", "2 Corinthiens"), L("Ga", "Galates"), L("Ep", "Éphésiens"), L("Ph", "Philippiens"),
      L("Col", "Colossiens"), L("1Th", "1 Thessaloniciens"), L("2Th", "2 Thessaloniciens"), L("1Tm", "1 Timothée"), L("2Tm", "2 Timothée"),
      L("Tt", "Tite"), L("Phm", "Philémon"), L("He", "Hébreux"),
    ],
  },
  { titre: "Autres lettres et Apocalypse", livres: [L("Jc", "Jacques"), L("1P", "1 Pierre"), L("2P", "2 Pierre"), L("1Jn", "1 Jean"), L("2Jn", "2 Jean"), L("3Jn", "3 Jean"), L("Jude", "Jude"), L("Ap", "Apocalypse")] },
];

export const PSAUMES: Livre = { code: "Ps", nom: "Psaumes" };

/** Les 150 psaumes, avec 9A/9B et 113A/113B comme dans la numérotation liturgique. */
export const NUMEROS_PSAUMES: string[] = Array.from({ length: 150 }, (_, i) => i + 1).flatMap((n) =>
  n === 9 || n === 113 ? [`${n}A`, `${n}B`] : [String(n)],
);

export function trouverLivre(code: string): Livre | undefined {
  if (code === "Ps") return PSAUMES;
  return [...ANCIEN_TESTAMENT, ...NOUVEAU_TESTAMENT].flatMap((g) => g.livres).find((l) => l.code === code);
}

export const lienAelfBible = (code: string, chapitre: string) => `https://www.aelf.org/bible/${code}/${chapitre}`;

export type Verset = { numero: string; texte: string };
export type Chapitre = { versets: Verset[]; chapitres: string[] };

const ENTITES: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "’", lsquo: "‘", laquo: "«", raquo: "»", hellip: "…", ndash: "–", mdash: "—", oelig: "œ", OElig: "Œ" };
function decoder(s: string) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n: string) => ENTITES[n] ?? m);
}
const enTexte = (html: string) => decoder(html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

/** Extrait les versets et la liste des chapitres d'une page de la Bible d'aelf.org. */
export function lireChapitre(html: string, code: string): Chapitre {
  const corps = html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, "");
  const versets: Verset[] = [];
  for (const m of corps.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const t = enTexte(m[1]);
    const v = /^(\d{1,3}[a-z]?)\s+(.+)$/i.exec(t);
    if (v) versets.push({ numero: String(Number(v[1].replace(/[a-z]$/i, ""))) + (v[1].match(/[a-z]$/i)?.[0] ?? ""), texte: v[2] });
  }
  const echappe = code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const chapitres: string[] = [];
  for (const m of corps.matchAll(new RegExp(`/bible/${echappe}/([0-9]+[AB]?)\\b`, "g"))) {
    if (!chapitres.includes(m[1])) chapitres.push(m[1]);
  }
  chapitres.sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
  return { versets, chapitres };
}

export async function chapitreBible(code: string, chapitre: string): Promise<Chapitre | null> {
  try {
    const rep = await fetch(`${SITE}/bible/${encodeURIComponent(code)}/${encodeURIComponent(chapitre)}`, {
      headers: { accept: "text/html" },
      next: { revalidate: 604800 },
      signal: AbortSignal.timeout(10000),
    });
    if (!rep.ok) return null;
    const c = lireChapitre(await rep.text(), code);
    return c.versets.length ? c : null;
  } catch {
    return null;
  }
}
