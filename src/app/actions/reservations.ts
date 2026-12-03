"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { aUnRole, exigerConnexion, exigerRole, ROLES_EQUIPE, ROLES_GESTION } from "@/lib/auth";
import { plageHoraire, unitesLibres } from "@/lib/reservations";
import { dateLongue, fcfa, heure } from "@/lib/format";
import { notifierUtilisateur } from "@/lib/notifications";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const entier = (f: FormData, k: string, def = 0) => Math.max(0, Math.round(Number(txt(f, k).replace(/\s/g, "")) || def));
function fin(chemin: string, msg: string, erreur = false): never {
  revalidatePath("/reservations");
  revalidatePath("/admin/reservations");
  redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}

/** Demande d'un paroissien (en attente) ou réservation directe par le secrétariat (confirmée). */
export async function demanderReservation(form: FormData) {
  const u = await exigerConnexion();
  const equipe = aUnRole(u, ROLES_EQUIPE);
  const retour = txt(form, "retour") === "admin" && equipe ? "/admin/reservations" : "/reservations";
  const ressource = await db.ressource.findUnique({ where: { id: txt(form, "ressourceId") } });
  const plage = plageHoraire(txt(form, "date"), txt(form, "de"), txt(form, "a"));
  const objet = txt(form, "objet");
  if (!ressource || !ressource.actif) fin(retour, "Choisissez une salle ou du matériel.", true);
  if (!plage) fin(retour, "Indiquez la date et des heures valides (la fin après le début).", true);
  if (!objet) fin(retour, "Indiquez l'objet de la réservation.", true);
  if (plage.debut < new Date(Date.now() - 864e5)) fin(retour, "Cette date est déjà passée.", true);
  const quantite = ressource.salle ? 1 : Math.max(1, entier(form, "quantite", 1));
  const libres = await unitesLibres(ressource.id, plage.debut, plage.fin);
  if (libres < quantite) {
    fin(retour, ressource.salle ? `${ressource.nom} est déjà réservée sur ce créneau.` : `Il ne reste que ${libres} ${ressource.nom.toLowerCase()} disponible(s) sur ce créneau.`, true);
  }
  const direct = retour === "/admin/reservations";
  await db.reservation.create({
    data: {
      ressourceId: ressource.id,
      ...plage,
      quantite,
      objet,
      demandeur: (direct && txt(form, "demandeur")) || `${u.prenoms} ${u.nom}`,
      telephone: (direct ? txt(form, "telephone") : u.telephone) || null,
      utilisateurId: direct ? null : u.id,
      statut: direct ? "CONFIRMEE" : "EN_ATTENTE",
      montant: ressource.tarif * quantite,
    },
  });
  fin(retour, direct ? "Réservation enregistrée." : "Demande envoyée. Le secrétariat vous confirmera la réservation.");
}

export async function traiterReservation(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const P = "/admin/reservations";
  const r = await db.reservation.findUnique({ where: { id: txt(form, "id") }, include: { ressource: true } });
  if (!r) fin(P, "Réservation introuvable.", true);
  const action = txt(form, "action");
  const note = txt(form, "note") || null;
  if (action === "confirmer") {
    if ((await unitesLibres(r.ressourceId, r.debut, r.fin, r.id)) < r.quantite) fin(P, `${r.ressource.nom} n'est plus disponible sur ce créneau.`, true);
    await db.reservation.update({ where: { id: r.id }, data: { statut: "CONFIRMEE", note } });
    await notifierUtilisateur(r.utilisateurId, { titre: "Réservation confirmée", corps: `${r.ressource.nom}, ${dateLongue(r.debut)} de ${heure(r.debut)} à ${heure(r.fin)}.${note ? ` ${note}` : ""}`, url: "/reservations" });
    fin(P, "Réservation confirmée.");
  }
  if (action === "refuser" || action === "annuler") {
    await db.reservation.update({ where: { id: r.id }, data: { statut: action === "refuser" ? "REFUSEE" : "ANNULEE", note } });
    await notifierUtilisateur(r.utilisateurId, { titre: action === "refuser" ? "Réservation non retenue" : "Réservation annulée", corps: `${r.ressource.nom}, ${dateLongue(r.debut)}.${note ? ` ${note}` : ""}`, url: "/reservations" });
    fin(P, action === "refuser" ? "Demande refusée." : "Réservation annulée.");
  }
  if (action === "encaisser" && r.montant > 0 && !r.encaisse) {
    const u = await exigerRole(ROLES_GESTION);
    const rubrique =
      (await db.rubriqueCompta.findFirst({ where: { sens: "RECETTE", actif: true, nom: { startsWith: "Location", mode: "insensitive" } } })) ??
      (await db.rubriqueCompta.findFirst({ where: { sens: "RECETTE", actif: true, code: null }, orderBy: { ordre: "desc" } }));
    if (!rubrique) fin(P, "Créez d'abord une rubrique de recette « Location de salles » dans la comptabilité.", true);
    const aujourdhui = new Date();
    await db.$transaction([
      db.operationCaisse.create({
        data: {
          date: new Date(Date.UTC(aujourdhui.getUTCFullYear(), aujourdhui.getUTCMonth(), aujourdhui.getUTCDate())),
          rubriqueId: rubrique.id,
          libelle: `${r.ressource.nom} · ${r.demandeur} (${r.objet})`,
          montant: r.montant,
          saisiParId: u.id,
        },
      }),
      db.reservation.update({ where: { id: r.id }, data: { encaisse: true } }),
    ]);
    revalidatePath("/admin/comptabilite");
    fin(P, `${fcfa(r.montant)} encaissés et inscrits en comptabilité.`);
  }
  fin(P, "Action inconnue.", true);
}

export async function annulerMaReservation(form: FormData) {
  const u = await exigerConnexion();
  await db.reservation.updateMany({ where: { id: txt(form, "id"), utilisateurId: u.id, statut: { in: ["EN_ATTENTE", "CONFIRMEE"] } }, data: { statut: "ANNULEE" } });
  fin("/reservations", "Réservation annulée.");
}

export async function enregistrerRessource(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const P = "/admin/reservations";
  const id = txt(form, "id");
  const salle = txt(form, "salle") !== "0";
  const data = {
    nom: txt(form, "nom"),
    description: txt(form, "description") || null,
    tarif: entier(form, "tarif"),
    quantite: salle ? 1 : Math.max(1, entier(form, "quantite", 1)),
  };
  if (!data.nom) fin(P, "Indiquez le nom.", true);
  try {
    if (id) await db.ressource.update({ where: { id }, data: { ...data, actif: form.get("actif") === "on" } });
    else await db.ressource.create({ data: { ...data, salle } });
  } catch {
    fin(P, "Ce nom existe déjà.", true);
  }
  fin(P, id ? "Fiche mise à jour." : salle ? "Salle ajoutée." : "Matériel ajouté.");
}
