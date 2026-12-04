import { aUnRole, ROLES_EQUIPE, utilisateurCourant } from "@/lib/auth";
import { LIBELLE_CATEGORIE_CATE, LIBELLE_STATUT_CATE } from "@/lib/catechese";
import { age, listeCatechumenes } from "@/lib/listeCatechese";
import { dateNumerique } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!aUnRole(await utilisateurCourant(), ROLES_EQUIPE)) return new Response("Accès réservé", { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { annee, liste } = await listeCatechumenes(sp);
  const c = (v: string | number | null | undefined) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lignes = [
    ["Nom", "Prénoms", "Date de naissance", "Âge", "Catégorie", "Année", "Groupe", "Parent", "Téléphone", "Baptisé(e)", "Paroisse du baptême", "Statut", "Denier attendu", "Denier payé", "Fin d'année"],
    ...liste.map((i) => [i.nom, i.prenoms, dateNumerique(i.dateNaissance), age(i.dateNaissance) ?? "", LIBELLE_CATEGORIE_CATE[i.categorie], i.groupe.niveau, i.groupe.nom, i.parent, i.telephone, i.baptise ? "Oui" : "Non", i.baptemeLieu,
      LIBELLE_STATUT_CATE[i.statut], i.du, i.paye, i.decision === "PASSE" ? "Passe" : i.decision === "REDOUBLE" ? "Redouble" : ""]),
  ];
  return new Response("﻿" + lignes.map((l) => l.map(c).join(";")).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="catechumenes-${annee}.csv"` },
  });
}
