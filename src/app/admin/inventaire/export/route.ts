import { aUnRole, ROLES_EQUIPE, utilisateurCourant } from "@/lib/auth";
import { LIBELLE_ETAT, listeBiens } from "@/lib/inventaire";
import { dateNumerique } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!aUnRole(await utilisateurCourant(), ROLES_EQUIPE)) return new Response("Accès réservé", { status: 403 });
  const biens = await listeBiens(Object.fromEntries(new URL(req.url).searchParams));
  const c = (v: string | number | null | undefined) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lignes = [
    ["Nom", "Catégorie", "Quantité", "Emplacement", "État", "Valeur (F CFA)", "Date d'acquisition", "Origine", "N° de série", "Remarques"],
    ...biens.map((b) => [b.nom, b.categorie, b.quantite, b.emplacement, LIBELLE_ETAT[b.etat], b.valeur, dateNumerique(b.dateAcquisition), b.origine, b.numeroSerie, b.notes]),
  ];
  return new Response("﻿" + lignes.map((l) => l.map(c).join(";")).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="inventaire-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
