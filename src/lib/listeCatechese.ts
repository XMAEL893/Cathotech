import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { anneePastorale, numeroAnnee } from "./catechese";

export type FiltresListe = { annee?: string; niveau?: string; q?: string; abandons?: string };

/** Tous les catéchumènes d'une année pastorale, filtrés par année de catéchèse (1 à 5, « autres ») et par nom. */
export async function listeCatechumenes(f: FiltresListe) {
  const annee = f.annee || anneePastorale();
  const q = (f.q ?? "").trim();
  const where: Prisma.InscriptionCatecheseWhereInput = {
    groupe: { anneePastorale: annee },
    ...(f.abandons ? {} : { statut: { not: "ABANDON" } }),
    ...(q
      ? { OR: [{ nom: { contains: q, mode: "insensitive" } }, { prenoms: { contains: q, mode: "insensitive" } }, { parent: { contains: q, mode: "insensitive" } }, { telephone: { contains: q } }] }
      : {}),
  };
  const tous = await db.inscriptionCatechese.findMany({ where, include: { groupe: true }, orderBy: [{ nom: "asc" }, { prenoms: "asc" }] });
  const n = f.niveau === "autres" ? null : Number(f.niveau) || undefined;
  const liste = f.niveau ? tous.filter((i) => numeroAnnee(i.groupe.niveau) === (n ?? null)) : tous;
  return { annee, liste: liste.sort((a, b) => (numeroAnnee(a.groupe.niveau) ?? 9) - (numeroAnnee(b.groupe.niveau) ?? 9) || a.nom.localeCompare(b.nom, "fr")) };
}

export function age(d: Date | null) {
  if (!d) return null;
  const now = new Date();
  let a = now.getUTCFullYear() - d.getUTCFullYear();
  if (now.getUTCMonth() < d.getUTCMonth() || (now.getUTCMonth() === d.getUTCMonth() && now.getUTCDate() < d.getUTCDate())) a--;
  return a;
}
