"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ModePaiement } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerConnexion, exigerRole, ROLES_GESTION } from "@/lib/auth";
import { demarrerPaiementContribution, nouveauNumeroRecu } from "@/lib/paiement";
import { envoyerPush } from "@/lib/notifications";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const somme = (f: FormData, k: string) => Math.max(0, Math.round(Number(txt(f, k).replace(/\s/g, "")) || 0));
function fin(msg: string, erreur = false, id = ""): never {
  revalidatePath("/admin/campagnes");
  revalidatePath("/dons");
  revalidatePath("/");
  redirect(`/admin/campagnes${id ? `?id=${id}&` : "?"}${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}

export async function enregistrerCampagne(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const id = txt(form, "id");
  const finLe = txt(form, "finLe");
  const data = {
    titre: txt(form, "titre"),
    description: txt(form, "description") || null,
    objectif: somme(form, "objectif"),
    finLe: finLe ? new Date(`${finLe}T00:00:00Z`) : null,
  };
  if (!data.titre) fin("Indiquez le titre de la campagne.", true, id);
  if (id) {
    await db.campagne.update({ where: { id }, data: { ...data, active: form.get("active") === "on" } });
    fin("Campagne mise à jour.", false, id);
  }
  const c = await db.campagne.create({ data });
  let message = "Campagne lancée.";
  if (form.get("prevenir") === "on") {
    await db.annonce.create({ data: { titre: data.titre, contenu: `${data.description ?? "Nouvelle campagne de dons."} Participez depuis l'application, rubrique « Campagnes de dons ».` } });
    try {
      const n = await envoyerPush(await db.abonnementPush.findMany(), { titre: `Campagne : ${data.titre}`, corps: data.description ?? "Participez depuis l'application.", url: "/dons" });
      message += ` Annonce publiée et notification reçue sur ${n} appareil(s).`;
    } catch (e) {
      console.error(e);
      message += " Annonce publiée (l'envoi des notifications a échoué).";
    }
  }
  fin(message, false, c.id);
}

export async function donnerCampagne(form: FormData) {
  const u = await exigerConnexion("/dons");
  function retour(m: string): never {
    redirect(`/dons?erreur=${encodeURIComponent(m)}`);
  }
  const c = await db.campagne.findFirst({ where: { id: txt(form, "campagneId"), active: true } });
  if (!c) retour("Cette campagne est terminée.");
  const m = somme(form, "autreMontant") || somme(form, "montant");
  if (m < 100) retour("Le montant minimum est de 100 F CFA.");
  if (m % 5 !== 0) retour("Le montant doit être un multiple de 5 F CFA (exigé par Mobile Money).");
  const don = await db.contribution.create({
    data: {
      numeroRecu: await nouveauNumeroRecu(),
      type: "DON",
      montant: m,
      annee: new Date().getUTCFullYear(),
      periode: c.titre,
      nomDonateur: txt(form, "nomDonateur") || `${u.prenoms} ${u.nom}`,
      utilisateurId: u.id,
      cebId: u.cebId,
      campagneId: c.id,
    },
  });
  let url = "";
  try {
    url = await demarrerPaiementContribution(don.id);
  } catch (e) {
    console.error(e);
    retour("Le service de paiement ne répond pas. Réessayez dans quelques minutes.");
  }
  redirect(url);
}

const MODES: ModePaiement[] = ["ESPECES", "ORANGE_MONEY", "MTN_MOMO", "MOOV_MONEY", "WAVE"];

/** Don remis au secrétariat ou à la quête spéciale pour une campagne. */
export async function saisirDonCampagne(form: FormData) {
  const moi = await exigerRole(ROLES_GESTION);
  const id = txt(form, "campagneId");
  const c = await db.campagne.findUnique({ where: { id } });
  if (!c) fin("Campagne introuvable.", true);
  const m = somme(form, "montant");
  const nom = txt(form, "nomDonateur");
  const mode = (txt(form, "mode") || "ESPECES") as ModePaiement;
  if (!m || !nom || !MODES.includes(mode)) fin("Indiquez le nom du donateur et le montant.", true, id);
  const tel = txt(form, "telephone").replace(/[^\d+]/g, "");
  const compte = tel ? await db.utilisateur.findUnique({ where: { telephone: tel } }) : null;
  const don = await db.contribution.create({
    data: {
      numeroRecu: await nouveauNumeroRecu(),
      type: "DON",
      montant: m,
      annee: new Date().getUTCFullYear(),
      periode: c.titre,
      nomDonateur: nom,
      statut: "PAYEE",
      modePaiement: mode,
      payeeLe: new Date(),
      utilisateurId: compte?.id,
      cebId: compte?.cebId ?? null,
      saisieParId: moi.id,
      campagneId: c.id,
    },
  });
  revalidatePath("/admin/comptabilite");
  fin(`Don de ${nom} enregistré (reçu ${don.numeroRecu}).`, false, id);
}
