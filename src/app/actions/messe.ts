"use server";

import { redirect } from "next/navigation";
import type { ModePaiement } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { demarrerPaiement, marquerPayee, modeSimulation, nouvelleReference } from "@/lib/paiement";
import { jourUtc } from "@/lib/format";
import { estNature, normaliserHeure } from "@/lib/intentions";

function erreur(message: string): never {
  redirect(`/messe?erreur=${encodeURIComponent(message)}`);
}

export async function creerDemande(form: FormData) {
  const u = await exigerConnexion("/messe");
  const typeId = String(form.get("typeId") ?? "");
  const intention = String(form.get("intention") ?? "").trim();
  const demandeur = String(form.get("demandeur") ?? "").trim() || `${u.prenoms} ${u.nom}`;
  const dateTexte = String(form.get("date") ?? "");
  const heure = normaliserHeure(String(form.get("heure") ?? ""));
  const nature = String(form.get("nature") ?? "");

  const type = await db.typeOffrande.findFirst({ where: { id: typeId, actif: true } });
  if (!type) erreur("Choisissez un type de messe.");
  if (!estNature(nature)) erreur("Indiquez pour qui ou pour quoi la messe est demandée.");
  if (intention.length < 3) erreur("Écrivez l'intention de la messe.");
  if (intention.length > 500) erreur("L'intention est trop longue (500 caractères maximum).");
  const date = new Date(`${dateTexte}T00:00:00Z`);
  if (isNaN(date.getTime()) || date < jourUtc()) erreur("Choisissez une date à venir.");

  const demande = await db.demandeMesse.create({
    data: {
      reference: await nouvelleReference(),
      intention,
      demandeur,
      nature,
      dateSouhaitee: date,
      heure,
      typeId: type.id,
      montant: type.montant,
      utilisateurId: u.id,
    },
  });
  let url: string;
  try {
    url = await demarrerPaiement(demande.id);
  } catch (e) {
    console.error(e);
    erreur("Le service de paiement ne répond pas. Réessayez dans quelques minutes.");
  }
  redirect(url);
}

const MODES: ModePaiement[] = ["ORANGE_MONEY", "MTN_MOMO", "MOOV_MONEY", "WAVE"];

/** Paiement factice, disponible seulement en mode simulation (sans clés CinetPay). */
export async function payerSimulation(form: FormData) {
  const u = await exigerConnexion("/mes-demandes");
  if (!modeSimulation()) redirect("/mes-demandes");
  const id = String(form.get("demandeId") ?? "");
  const mode = String(form.get("mode") ?? "") as ModePaiement;
  const tel = String(form.get("telephone") ?? "").trim();
  const d = await db.demandeMesse.findFirst({ where: { id, utilisateurId: u.id, statut: "EN_ATTENTE_PAIEMENT" } });
  if (!d) redirect("/mes-demandes");
  if (!MODES.includes(mode) || tel.replace(/\D/g, "").length < 8) {
    redirect(`/messe/paiement/${id}?erreur=${encodeURIComponent("Choisissez un opérateur et indiquez votre numéro.")}`);
  }
  await marquerPayee(id, mode, tel);
  redirect(`/messe/confirmation/${id}`);
}

export async function reprendrePaiement(form: FormData) {
  const u = await exigerConnexion("/mes-demandes");
  const id = String(form.get("demandeId") ?? "");
  const d = await db.demandeMesse.findFirst({ where: { id, utilisateurId: u.id, statut: "EN_ATTENTE_PAIEMENT" } });
  if (!d) redirect("/mes-demandes");
  redirect(await demarrerPaiement(id));
}
