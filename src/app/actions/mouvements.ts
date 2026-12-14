"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ModePaiement } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerConnexion, normaliserTelephone } from "@/lib/auth";
import { estResponsableMouvement, peutGererMouvement } from "@/lib/mouvements";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
/** Un numéro est valable s'il a au moins 8 chiffres. */
const telValide = (t: string | null | undefined) => (t ?? "").replace(/\D/g, "").length >= 8;
function fin(mouvementId: string, msg: string, erreur = false): never {
  revalidatePath(`/mouvements/${mouvementId}`);
  redirect(`/mouvements/${mouvementId}?${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}

async function exigerGestion(mouvementId: string) {
  const u = await exigerConnexion(`/mouvements/${mouvementId}`);
  if (!(await peutGererMouvement(u, mouvementId))) redirect("/");
  return u;
}

export async function ajouterMembre(form: FormData) {
  const mouvementId = txt(form, "mouvementId");
  await exigerGestion(mouvementId);
  const tel = normaliserTelephone(txt(form, "telephone"));
  if (!txt(form, "nom") || !txt(form, "prenoms")) fin(mouvementId, "Indiquez le nom et les prénoms.", true);
  if (!telValide(tel)) fin(mouvementId, "Le numéro de téléphone du membre est obligatoire.", true);
  const compte = tel ? await db.utilisateur.findUnique({ where: { telephone: tel } }) : null;
  await db.membreMouvement.create({
    data: { mouvementId, nom: txt(form, "nom"), prenoms: txt(form, "prenoms"), telephone: tel, fonction: txt(form, "fonction") || null, utilisateurId: compte?.id },
  });
  fin(mouvementId, "Membre ajouté.");
}

export async function modifierMembre(form: FormData) {
  const mouvementId = txt(form, "mouvementId");
  await exigerGestion(mouvementId);
  const action = txt(form, "action");
  const where = { id: txt(form, "id"), mouvementId };
  if (action === "accepter") {
    const m = await db.membreMouvement.findFirst({ where });
    if (!telValide(m?.telephone)) fin(mouvementId, "Adhésion non valide : le demandeur n'a pas donné de numéro de téléphone.", true);
    await db.membreMouvement.updateMany({ where, data: { enAttente: false, actif: true } });
  }
  else if (action === "retirer") await db.membreMouvement.updateMany({ where, data: { actif: false, enAttente: false } });
  else if (action === "fonction") await db.membreMouvement.updateMany({ where, data: { fonction: txt(form, "fonction") || null } });
  fin(mouvementId, "Membre mis à jour.");
}

const MODES: ModePaiement[] = ["ESPECES", "ORANGE_MONEY", "MTN_MOMO", "MOOV_MONEY", "WAVE"];

export async function enregistrerCotisation(form: FormData) {
  const mouvementId = txt(form, "mouvementId");
  const u = await exigerGestion(mouvementId);
  if (!(await estResponsableMouvement(u, mouvementId))) fin(mouvementId, "Seul le responsable du mouvement gère les cotisations.", true);
  const montant = Math.round(Number(txt(form, "montant").replace(/\s/g, "")) || 0);
  const membre = await db.membreMouvement.findFirst({ where: { id: txt(form, "membreId"), mouvementId } });
  const mode = (MODES.includes(txt(form, "mode") as ModePaiement) ? txt(form, "mode") : "ESPECES") as ModePaiement;
  if (!membre || montant <= 0 || !txt(form, "periode")) fin(mouvementId, "Choisissez le membre, la période et le montant.", true);
  await db.cotisationMouvement.create({ data: { membreId: membre.id, montant, periode: txt(form, "periode"), mode } });
  fin(mouvementId, `Cotisation de ${membre.prenoms} enregistrée.`);
}

export async function enregistrerReunion(form: FormData) {
  const mouvementId = txt(form, "mouvementId");
  await exigerGestion(mouvementId);
  const id = txt(form, "id");
  const nb = txt(form, "nbPresents");
  if (id) {
    await db.activiteMouvement.updateMany({
      where: { id, mouvementId },
      data: { compteRendu: txt(form, "compteRendu") || null, nbPresents: nb ? Number(nb) : null },
    });
    fin(mouvementId, "Compte rendu enregistré.");
  }
  const date = new Date(`${txt(form, "date")}:00Z`);
  if (!txt(form, "titre") || isNaN(date.getTime())) fin(mouvementId, "Indiquez un titre et une date.", true);
  await db.activiteMouvement.create({ data: { mouvementId, titre: txt(form, "titre"), date, lieu: txt(form, "lieu") || null } });
  fin(mouvementId, "Réunion ajoutée au programme.");
}

/** Jours de rencontre habituels : un ou plusieurs jours de la semaine, à une heure fixe. */
export async function ajouterRencontres(form: FormData) {
  const mouvementId = txt(form, "mouvementId");
  await exigerGestion(mouvementId);
  const jours = form.getAll("jour").map(Number).filter((j) => Number.isInteger(j) && j >= 0 && j <= 6);
  const heure = txt(form, "heure");
  const semaine = Number(txt(form, "semaine")) || null;
  if (!jours.length || !/^\d{2}:\d{2}$/.test(heure) || !txt(form, "titre")) fin(mouvementId, "Cochez au moins un jour et indiquez l'heure et l'objet de la rencontre.", true);
  await db.rencontreMouvement.createMany({
    data: jours.map((jour) => ({ mouvementId, jour, heure, semaine: semaine && semaine >= 1 && semaine <= 5 ? semaine : null, titre: txt(form, "titre"), lieu: txt(form, "lieu") || null })),
  });
  fin(mouvementId, jours.length > 1 ? "Jours de rencontre ajoutés." : "Jour de rencontre ajouté.");
}

export async function supprimerRencontre(form: FormData) {
  const mouvementId = txt(form, "mouvementId");
  await exigerGestion(mouvementId);
  await db.rencontreMouvement.deleteMany({ where: { id: txt(form, "id"), mouvementId } });
  fin(mouvementId, "Jour de rencontre retiré.");
}

/** Compte rendu d'une rencontre habituelle passée : elle devient une activité datée, sans saisir de date. */
export async function noterRencontre(form: FormData) {
  const mouvementId = txt(form, "mouvementId");
  await exigerGestion(mouvementId);
  const r = await db.rencontreMouvement.findFirst({ where: { id: txt(form, "rencontreId"), mouvementId } });
  const date = new Date(Number(txt(form, "date")));
  if (!r || isNaN(date.getTime())) fin(mouvementId, "Rencontre introuvable.", true);
  const nb = txt(form, "nbPresents");
  const data = { compteRendu: txt(form, "compteRendu") || null, nbPresents: nb ? Number(nb) : null };
  const deja = await db.activiteMouvement.findFirst({ where: { mouvementId, date } });
  if (deja) await db.activiteMouvement.update({ where: { id: deja.id }, data });
  else await db.activiteMouvement.create({ data: { mouvementId, date, titre: r.titre, lieu: r.lieu, ...data } });
  fin(mouvementId, "Compte rendu enregistré.");
}

export async function reglerMouvement(form: FormData) {
  const mouvementId = txt(form, "mouvementId");
  const u = await exigerGestion(mouvementId);
  // La cotisation interne ne se règle que par le responsable : le champ n'est pas proposé au secrétariat.
  const cotisation = form.has("cotisation") && (await estResponsableMouvement(u, mouvementId))
    ? { cotisation: Math.round(Number(txt(form, "cotisation").replace(/\s/g, "")) || 0) }
    : {};
  await db.mouvement.update({ where: { id: mouvementId }, data: { description: txt(form, "description") || null, ...cotisation } });
  fin(mouvementId, "Mouvement mis à jour.");
}

/** Un paroissien demande à rejoindre un mouvement. */
export async function demanderAdhesion(form: FormData) {
  const u = await exigerConnexion("/mouvements");
  const mouvementId = txt(form, "mouvementId");
  // Le numéro de téléphone est obligatoire : sans lui, l'adhésion n'est pas valide.
  const telephone = normaliserTelephone(txt(form, "telephone"));
  if (!telValide(telephone)) redirect(`/mouvements?erreur=${encodeURIComponent("Indiquez votre numéro de téléphone pour rejoindre le mouvement : sans numéro, l'adhésion n'est pas valide.")}`);
  const deja = await db.membreMouvement.findFirst({ where: { mouvementId, utilisateurId: u.id, actif: true } });
  if (!deja) {
    await db.membreMouvement.create({
      data: { mouvementId, nom: u.nom, prenoms: u.prenoms, telephone, utilisateurId: u.id, enAttente: true },
    });
  }
  redirect(`/mouvements?ok=${encodeURIComponent("Votre demande a été envoyée au responsable.")}`);
}
