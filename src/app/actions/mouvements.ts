"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ModePaiement } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { peutGererMouvement } from "@/lib/mouvements";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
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
  if (!txt(form, "nom") || !txt(form, "prenoms")) fin(mouvementId, "Indiquez le nom et les prénoms.", true);
  const tel = txt(form, "telephone").replace(/[^\d+]/g, "");
  const compte = tel ? await db.utilisateur.findUnique({ where: { telephone: tel } }) : null;
  await db.membreMouvement.create({
    data: { mouvementId, nom: txt(form, "nom"), prenoms: txt(form, "prenoms"), telephone: tel || null, fonction: txt(form, "fonction") || null, utilisateurId: compte?.id },
  });
  fin(mouvementId, "Membre ajouté.");
}

export async function modifierMembre(form: FormData) {
  const mouvementId = txt(form, "mouvementId");
  await exigerGestion(mouvementId);
  const action = txt(form, "action");
  const where = { id: txt(form, "id"), mouvementId };
  if (action === "accepter") await db.membreMouvement.updateMany({ where, data: { enAttente: false, actif: true } });
  else if (action === "retirer") await db.membreMouvement.updateMany({ where, data: { actif: false, enAttente: false } });
  else if (action === "fonction") await db.membreMouvement.updateMany({ where, data: { fonction: txt(form, "fonction") || null } });
  fin(mouvementId, "Membre mis à jour.");
}

const MODES: ModePaiement[] = ["ESPECES", "ORANGE_MONEY", "MTN_MOMO", "MOOV_MONEY", "WAVE"];

export async function enregistrerCotisation(form: FormData) {
  const mouvementId = txt(form, "mouvementId");
  await exigerGestion(mouvementId);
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

export async function reglerMouvement(form: FormData) {
  const mouvementId = txt(form, "mouvementId");
  await exigerGestion(mouvementId);
  await db.mouvement.update({
    where: { id: mouvementId },
    data: { description: txt(form, "description") || null, cotisation: Math.round(Number(txt(form, "cotisation").replace(/\s/g, "")) || 0) },
  });
  fin(mouvementId, "Mouvement mis à jour.");
}

/** Un paroissien demande à rejoindre un mouvement. */
export async function demanderAdhesion(form: FormData) {
  const u = await exigerConnexion("/mouvements");
  const mouvementId = txt(form, "mouvementId");
  const deja = await db.membreMouvement.findFirst({ where: { mouvementId, utilisateurId: u.id, actif: true } });
  if (!deja) {
    await db.membreMouvement.create({
      data: { mouvementId, nom: u.nom, prenoms: u.prenoms, telephone: u.telephone, utilisateurId: u.id, enAttente: true },
    });
  }
  redirect(`/mouvements?ok=${encodeURIComponent("Votre demande a été envoyée au responsable.")}`);
}
