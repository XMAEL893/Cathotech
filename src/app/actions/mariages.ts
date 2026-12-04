"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { StatutDossierMariage } from "@prisma/client";
import { db, getParametres } from "@/lib/db";
import { exigerConnexion, exigerRole, ROLES_EQUIPE } from "@/lib/auth";
import { notifierUtilisateur } from "@/lib/notifications";
import { LIBELLE_STATUT_MARIAGE, nouvelleReferenceDossier } from "@/lib/dossiers";
import { dateLongue } from "@/lib/format";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const date = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null);
function versDossier(id: string, msg: string, erreur = false): never {
  revalidatePath("/admin/mariages");
  revalidatePath("/mariage");
  redirect(`/admin/mariages/${id}?${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}

export async function demanderMariage(form: FormData) {
  const u = await exigerConnexion("/mariage");
  const retour = (m: string, e = true): never => redirect(`/mariage?${e ? "erreur" : "ok"}=${encodeURIComponent(m)}`);
  const d = {
    nomEpoux: txt(form, "nomEpoux").toUpperCase(),
    prenomsEpoux: txt(form, "prenomsEpoux"),
    telEpoux: txt(form, "telEpoux") || null,
    nomEpouse: txt(form, "nomEpouse").toUpperCase(),
    prenomsEpouse: txt(form, "prenomsEpouse"),
    telEpouse: txt(form, "telEpouse") || null,
    dateSouhaitee: date(txt(form, "dateSouhaitee")),
    message: txt(form, "message") || null,
  };
  if (!d.nomEpoux || !d.prenomsEpoux || !d.nomEpouse || !d.prenomsEpouse) return retour("Indiquez les noms et prénoms des deux fiancés.");
  if (d.dateSouhaitee && d.dateSouhaitee.getTime() < Date.now() + 90 * 864e5) {
    return retour("Le mariage se prépare au moins 3 mois à l'avance : choisissez une date plus lointaine, ou laissez la date vide et parlez-en au prêtre.");
  }
  await db.dossierMariage.create({ data: { ...d, reference: await nouvelleReferenceDossier("MAR"), utilisateurId: u.id } });
  revalidatePath("/admin/mariages");
  retour("Demande envoyée. Le secrétariat vous contactera pour le premier entretien avec le prêtre.", false);
}

export async function mettreAJourMariage(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const id = txt(form, "id");
  const avant = await db.dossierMariage.findUnique({ where: { id } });
  if (!avant) redirect("/admin/mariages");
  const p = await getParametres();
  const pieces = p.piecesMariage.filter((_, i) => form.get(`piece-${i}`) === "on");
  const etapes = p.etapesMariage.filter((_, i) => form.get(`etape-${i}`) === "on");
  const statut = txt(form, "statut") as StatutDossierMariage;
  const data = {
    statut: statut in LIBELLE_STATUT_MARIAGE ? statut : avant.statut,
    // On garde les pièces et étapes cochées autrefois qui ne sont plus dans la liste des Paramètres.
    piecesRecues: [...pieces, ...avant.piecesRecues.filter((x) => !p.piecesMariage.includes(x))],
    etapesFaites: [...etapes, ...avant.etapesFaites.filter((x) => !p.etapesMariage.includes(x))],
    dateSouhaitee: date(txt(form, "dateSouhaitee")),
    heure: txt(form, "heure") || null,
    lieu: txt(form, "lieu") || null,
    celebrant: txt(form, "celebrant") || null,
    notes: txt(form, "notes") || null,
  };
  await db.dossierMariage.update({ where: { id }, data });
  const changements: string[] = [];
  if (data.statut !== avant.statut) changements.push(LIBELLE_STATUT_MARIAGE[data.statut]);
  if (data.dateSouhaitee && data.dateSouhaitee.getTime() !== avant.dateSouhaitee?.getTime()) changements.push(`date retenue : ${dateLongue(data.dateSouhaitee)}${data.heure ? ` à ${data.heure}` : ""}`);
  const nouvellesPieces = pieces.filter((x) => !avant.piecesRecues.includes(x)).length;
  if (nouvellesPieces) changements.push(`${nouvellesPieces} pièce(s) reçue(s)`);
  if (changements.length) {
    await notifierUtilisateur(avant.utilisateurId, { titre: "Votre dossier de mariage", corps: `${changements.join(" · ")}.`, url: "/mariage" });
  }
  versDossier(id, "Dossier enregistré.");
}

export async function publierBans(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const id = txt(form, "id");
  const d = await db.dossierMariage.findUnique({ where: { id } });
  if (!d) redirect("/admin/mariages");
  if (!d.dateSouhaitee) versDossier(id, "Fixez d'abord la date du mariage.", true);
  const p = await getParametres();
  await db.annonce.create({
    data: {
      titre: "Publication des bans",
      contenu: `Il y a promesse de mariage entre ${d.prenomsEpoux} ${d.nomEpoux} et ${d.prenomsEpouse} ${d.nomEpouse}. Le mariage sera célébré le ${dateLongue(d.dateSouhaitee)}${d.heure ? ` à ${d.heure}` : ""}${d.lieu ? ` (${d.lieu})` : ""}. Si quelqu'un connaît un empêchement à ce mariage, il est tenu en conscience de le signaler au curé de la paroisse.`,
      expireLe: d.dateSouhaitee,
    },
  });
  const etapeBans = p.etapesMariage.find((e) => /bans/i.test(e));
  await db.dossierMariage.update({
    where: { id },
    data: {
      bansPubliesLe: new Date(),
      statut: ["DEMANDE", "EN_PREPARATION"].includes(d.statut) ? "BANS_PUBLIES" : d.statut,
      etapesFaites: etapeBans && !d.etapesFaites.includes(etapeBans) ? [...d.etapesFaites, etapeBans] : d.etapesFaites,
    },
  });
  await notifierUtilisateur(d.utilisateurId, { titre: "Vos bans sont publiés", corps: "La publication des bans de votre mariage est affichée dans les annonces de la paroisse.", url: "/mariage" });
  revalidatePath("/");
  revalidatePath("/admin/annonces");
  versDossier(id, "Bans publiés dans les annonces de la paroisse (affichés jusqu'au jour du mariage). Lisez-les aussi à la messe.");
}

export async function enregistrerListesMariage(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const lignes = (k: string) => [...new Set(txt(form, k).split("\n").map((x) => x.trim()).filter(Boolean))].slice(0, 30);
  await db.parametres.update({ where: { id: 1 }, data: { piecesMariage: lignes("pieces"), etapesMariage: lignes("etapes") } });
  revalidatePath("/admin/mariages");
  redirect(`/admin/mariages?ok=${encodeURIComponent("Listes enregistrées.")}`);
}
