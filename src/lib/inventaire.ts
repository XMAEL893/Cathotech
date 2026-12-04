import type { EtatBien, Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export const LIBELLE_ETAT: Record<EtatBien, string> = { NEUF: "Neuf", BON: "Bon état", USAGE: "Usagé", A_REPARER: "À réparer", HORS_SERVICE: "Hors service" };
export const CLASSE_ETAT: Record<EtatBien, string> = { NEUF: "pill pill-ok", BON: "pill pill-ok", USAGE: "pill pill-neutre", A_REPARER: "pill pill-attente", HORS_SERVICE: "pill pill-erreur" };
export const ETATS = Object.keys(LIBELLE_ETAT) as EtatBien[];

export type FiltresInventaire = { q?: string; categorie?: string; etat?: string; emplacement?: string; sortis?: string };

export async function listeBiens(f: FiltresInventaire) {
  const where: Prisma.BienWhereInput = {
    sorti: f.sortis === "1",
    ...(f.categorie ? { categorie: f.categorie } : {}),
    ...(f.etat && f.etat in LIBELLE_ETAT ? { etat: f.etat as EtatBien } : {}),
    ...(f.emplacement ? { emplacement: f.emplacement } : {}),
    ...(f.q ? { OR: ["nom", "notes", "numeroSerie", "origine"].map((k) => ({ [k]: { contains: f.q, mode: "insensitive" } })) } : {}),
  };
  return db.bien.findMany({ where, orderBy: [{ categorie: "asc" }, { nom: "asc" }] });
}
