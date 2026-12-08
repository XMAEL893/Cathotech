import type { RubriqueCompta, SensOperation } from "@prisma/client";
import { db, getParametres } from "@/lib/db";

export const MODES_CAISSE = ["Espèces", "Mobile Money", "Chèque", "Virement bancaire"];
export const LIBELLE_SENS: Record<SensOperation, string> = { RECETTE: "Recette", DEPENSE: "Dépense" };

/** Premier jour du mois (UTC) et premier jour du mois suivant. */
export function bornesMois(annee: number, mois: number) {
  return { debut: new Date(Date.UTC(annee, mois - 1, 1)), fin: new Date(Date.UTC(annee, mois, 1)) };
}

const STATUTS_MESSE_PAYEE = ["PAYEE", "VALIDEE", "CELEBREE"] as const;

export type LigneBilan = { rubrique: RubriqueCompta; montant: number; nb: number; automatique: boolean };

/**
 * Totaux par rubrique sur [debut, fin) : opérations saisies à la caisse
 * + offrandes de messe, dîme, denier du culte, dons et extraits d'actes payés dans l'application ou au bureau.
 */
export async function bilanPeriode(debut: Date | null, fin: Date) {
  const plage = debut ? { gte: debut, lt: fin } : { lt: fin };
  const extraitPaye = { payeeLe: plage, statut: { notIn: ["EN_ATTENTE_PAIEMENT", "ANNULE"] as ("EN_ATTENTE_PAIEMENT" | "ANNULE")[] } };
  const [rubriques, ops, messes, contribs, messesMomo, contribsMomo, extraits, extraitsMomo, versements, versementsMomo, loyers, loyersMomo] = await Promise.all([
    db.rubriqueCompta.findMany({ orderBy: [{ sens: "asc" }, { ordre: "asc" }, { nom: "asc" }] }),
    db.operationCaisse.groupBy({ by: ["rubriqueId"], where: { date: plage }, _sum: { montant: true }, _count: true }),
    db.demandeMesse.aggregate({ where: { payeeLe: plage, statut: { in: [...STATUTS_MESSE_PAYEE] } }, _sum: { montant: true }, _count: true }),
    db.contribution.groupBy({ by: ["type"], where: { payeeLe: plage, statut: "PAYEE" }, _sum: { montant: true }, _count: true }),
    db.demandeMesse.aggregate({ where: { payeeLe: plage, statut: { in: [...STATUTS_MESSE_PAYEE] }, modePaiement: { notIn: ["ESPECES"] } }, _sum: { montant: true } }),
    db.contribution.aggregate({ where: { payeeLe: plage, statut: "PAYEE", modePaiement: { notIn: ["ESPECES"] } }, _sum: { montant: true } }),
    db.demandeExtrait.aggregate({ where: extraitPaye, _sum: { montant: true }, _count: true }),
    db.demandeExtrait.aggregate({ where: { ...extraitPaye, modePaiement: { notIn: ["ESPECES"] } }, _sum: { montant: true } }),
    db.versementMouvement.aggregate({ where: { payeLe: plage, statut: "PAYEE" }, _sum: { montant: true }, _count: true }),
    db.versementMouvement.aggregate({ where: { payeLe: plage, statut: "PAYEE", modePaiement: { notIn: ["ESPECES"] } }, _sum: { montant: true } }),
    db.versementLoyer.aggregate({ where: { payeLe: plage, statut: "PAYEE" }, _sum: { montant: true }, _count: true }),
    db.versementLoyer.aggregate({ where: { payeLe: plage, statut: "PAYEE", modePaiement: { notIn: ["ESPECES"] } }, _sum: { montant: true } }),
  ]);
  const auto: Record<string, { montant: number; nb: number }> = {
    MESSES: { montant: messes._sum.montant ?? 0, nb: messes._count },
    EXTRAITS: { montant: extraits._sum.montant ?? 0, nb: extraits._count },
    REDEVANCES: { montant: versements._sum.montant ?? 0, nb: versements._count },
    LOYERS: { montant: loyers._sum.montant ?? 0, nb: loyers._count },
  };
  for (const c of contribs) auto[c.type] = { montant: c._sum.montant ?? 0, nb: c._count };

  const lignes: LigneBilan[] = rubriques.map((r) => {
    const o = ops.find((x) => x.rubriqueId === r.id);
    const a = r.code ? auto[r.code] : undefined;
    return {
      rubrique: r,
      montant: (o?._sum.montant ?? 0) + (a?.montant ?? 0),
      nb: (o?._count ?? 0) + (a?.nb ?? 0),
      automatique: !!a || (!!r.code && r.code !== "REVERSEMENT_DIOCESE"),
    };
  });
  const recettes = lignes.filter((l) => l.rubrique.sens === "RECETTE");
  const depenses = lignes.filter((l) => l.rubrique.sens === "DEPENSE");
  const totalRecettes = recettes.reduce((s, l) => s + l.montant, 0);
  const totalDepenses = depenses.reduce((s, l) => s + l.montant, 0);
  const partDiocese = recettes.map((l) => ({ ...l, du: Math.round((l.montant * l.rubrique.partDiocese) / 100) })).filter((l) => l.rubrique.partDiocese > 0);
  const totalDu = partDiocese.reduce((s, l) => s + l.du, 0);
  const dejaReverse = depenses.filter((l) => l.rubrique.code === "REVERSEMENT_DIOCESE").reduce((s, l) => s + l.montant, 0);
  const mobileMoney = (messesMomo._sum.montant ?? 0) + (contribsMomo._sum.montant ?? 0) + (extraitsMomo._sum.montant ?? 0) + (versementsMomo._sum.montant ?? 0) + (loyersMomo._sum.montant ?? 0);
  return { recettes, depenses, totalRecettes, totalDepenses, solde: totalRecettes - totalDepenses, partDiocese, totalDu, dejaReverse, mobileMoney };
}

/** Argent disponible au début de la date donnée (solde initial + recettes − dépenses depuis le début de la comptabilité). */
export async function soldeAu(date: Date) {
  const p = await getParametres();
  if (p.debutCompta && date <= p.debutCompta) return p.soldeInitial;
  const b = await bilanPeriode(p.debutCompta, date);
  return p.soldeInitial + b.solde;
}
