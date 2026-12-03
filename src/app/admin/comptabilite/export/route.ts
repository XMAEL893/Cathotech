import { db } from "@/lib/db";
import { aUnRole, ROLES_EQUIPE, utilisateurCourant } from "@/lib/auth";
import { bilanPeriode, bornesMois, soldeAu } from "@/lib/compta";
import { dateCourte, MOIS } from "@/lib/format";

export const dynamic = "force-dynamic";

/** Journal du mois au format CSV (s'ouvre dans Excel). */
export async function GET(req: Request) {
  const u = await utilisateurCourant();
  if (!aUnRole(u, ROLES_EQUIPE)) return new Response("Accès réservé", { status: 403 });
  const url = new URL(req.url);
  const maintenant = new Date();
  const annee = Number(url.searchParams.get("annee")) || maintenant.getUTCFullYear();
  const mois = Math.min(12, Math.max(1, Number(url.searchParams.get("mois")) || maintenant.getUTCMonth() + 1));
  const { debut, fin } = bornesMois(annee, mois);
  const [ops, bilan, ouverture] = await Promise.all([
    db.operationCaisse.findMany({ where: { date: { gte: debut, lt: fin } }, include: { rubrique: true }, orderBy: { date: "asc" } }),
    bilanPeriode(debut, fin),
    soldeAu(debut),
  ]);
  const c = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lignes: (string | number)[][] = [
    [`Comptabilité ${MOIS[mois - 1]} ${annee}`],
    [],
    ["Solde au début du mois", ouverture],
    [],
    ["Date", "Sens", "Rubrique", "Détail", "Mode", "Pièce", "Recette", "Dépense"],
    ...ops.map((o) => [dateCourte(o.date), o.rubrique.sens === "RECETTE" ? "Recette" : "Dépense", o.rubrique.nom, o.libelle, o.mode, o.piece ?? "",
      o.rubrique.sens === "RECETTE" ? o.montant : "", o.rubrique.sens === "DEPENSE" ? o.montant : ""]),
    ...bilan.recettes.filter((l) => l.automatique && l.montant > 0).map((l) => ["", "Recette", l.rubrique.nom, `${l.nb} paiement(s) enregistrés dans l'application`, "", "", l.montant, ""]),
    [],
    ["Total des recettes", bilan.totalRecettes],
    ["Total des dépenses", bilan.totalDepenses],
    ["Solde à la fin du mois", ouverture + bilan.solde],
    ["Part due au diocèse", bilan.totalDu],
  ];
  const csv = "﻿" + lignes.map((l) => l.map(c).join(";")).join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="comptabilite-${annee}-${String(mois).padStart(2, "0")}.csv"`,
    },
  });
}
