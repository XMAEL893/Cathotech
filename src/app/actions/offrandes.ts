"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ModePaiement, TypeContribution } from "@prisma/client";
import { db, getParametres } from "@/lib/db";
import { denierAttendu } from "@/lib/catechese";
import { exigerConnexion, exigerRole, ROLES_GESTION } from "@/lib/auth";
import { demarrerPaiementContribution, marquerContributionPayee, modeSimulation, nouveauNumeroRecu } from "@/lib/paiement";

const TYPES: TypeContribution[] = ["DIME", "DENIER_DU_CULTE", "DON"];
const MODES: ModePaiement[] = ["ORANGE_MONEY", "MTN_MOMO", "MOOV_MONEY", "WAVE", "ESPECES"];
const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function erreur(msg: string): never {
  redirect(`/offrandes?erreur=${encodeURIComponent(msg)}`);
}
const montant = (f: FormData) => Math.round(Number(txt(f, "montant").replace(/\s/g, "")) || 0);

export async function creerContribution(form: FormData) {
  const u = await exigerConnexion("/offrandes");
  const type = txt(form, "type") as TypeContribution;
  const m = montant(form);
  const annee = Number(txt(form, "annee")) || new Date().getFullYear();
  if (!TYPES.includes(type)) erreur("Choisissez le type de contribution.");
  if (m < 100) erreur("Le montant minimum est de 100 F CFA.");
  if (m % 5 !== 0) erreur("Le montant doit être un multiple de 5 F CFA (exigé par Mobile Money).");
  const c = await db.contribution.create({
    data: {
      numeroRecu: await nouveauNumeroRecu(),
      type,
      montant: m,
      annee,
      periode: txt(form, "periode") || null,
      nomDonateur: txt(form, "nomDonateur") || `${u.prenoms} ${u.nom}`,
      utilisateurId: u.id,
      cebId: u.cebId,
    },
  });
  let url: string;
  try {
    url = await demarrerPaiementContribution(c.id);
  } catch (e) {
    console.error(e);
    erreur("Le service de paiement ne répond pas. Réessayez dans quelques minutes.");
  }
  redirect(url);
}

export async function payerContributionSimulation(form: FormData) {
  const u = await exigerConnexion("/offrandes");
  if (!modeSimulation()) redirect("/offrandes");
  const id = txt(form, "id");
  const mode = txt(form, "mode") as ModePaiement;
  const tel = txt(form, "telephone");
  const c = await db.contribution.findFirst({ where: { id, utilisateurId: u.id, statut: "EN_ATTENTE_PAIEMENT" } });
  if (!c) redirect("/offrandes");
  if (!MODES.includes(mode) || mode === "ESPECES" || tel.replace(/\D/g, "").length < 8) {
    redirect(`/offrandes/paiement/${id}?erreur=${encodeURIComponent("Choisissez un opérateur et indiquez votre numéro.")}`);
  }
  await marquerContributionPayee(id, mode, tel);
  redirect(`/offrandes/recu/${id}`);
}

export async function reprendrePaiementContribution(form: FormData) {
  const u = await exigerConnexion("/offrandes");
  const id = txt(form, "id");
  const c = await db.contribution.findFirst({ where: { id, utilisateurId: u.id, statut: "EN_ATTENTE_PAIEMENT" } });
  if (!c) redirect("/offrandes");
  redirect(await demarrerPaiementContribution(id));
}

/* ---- Secrétariat ---- */

export async function saisirContribution(form: FormData) {
  const moi = await exigerRole(ROLES_GESTION);
  const type = txt(form, "type") as TypeContribution;
  const m = montant(form);
  const mode = (txt(form, "mode") || "ESPECES") as ModePaiement;
  const nom = txt(form, "nomDonateur");
  const annee = Number(txt(form, "annee")) || new Date().getFullYear();
  if (!TYPES.includes(type) || m <= 0 || !nom || !MODES.includes(mode)) {
    redirect(`/admin/contributions?annee=${annee}&erreur=${encodeURIComponent("Indiquez le type, le nom et le montant.")}`);
  }
  // Rattacher au compte du paroissien si son numéro est indiqué
  const tel = txt(form, "telephone").replace(/[^\d+]/g, "");
  const compte = tel ? await db.utilisateur.findUnique({ where: { telephone: tel } }) : null;
  const c = await db.contribution.create({
    data: {
      numeroRecu: await nouveauNumeroRecu(),
      type,
      montant: m,
      annee,
      periode: txt(form, "periode") || null,
      nomDonateur: nom,
      statut: "PAYEE",
      modePaiement: mode,
      payeeLe: new Date(),
      utilisateurId: compte?.id,
      cebId: txt(form, "cebId") || compte?.cebId || null,
      saisieParId: moi.id,
    },
  });
  revalidatePath("/admin/contributions");
  redirect(`/offrandes/recu/${c.id}`);
}

export async function annulerContribution(form: FormData) {
  await exigerRole(["ADMIN"]);
  await db.contribution.update({ where: { id: txt(form, "id") }, data: { statut: "ANNULEE" } }).catch(() => null);
  redirect(`/admin/contributions?ok=${encodeURIComponent("Contribution annulée.")}`);
}

/** Un parent paie en ligne le denier du culte de son enfant inscrit au catéchisme. */
export async function payerDenierCatechumene(form: FormData) {
  const u = await exigerConnexion("/catechese");
  const i = await db.inscriptionCatechese.findFirst({
    where: { id: txt(form, "inscriptionId"), utilisateurId: u.id },
    include: { groupe: true, contributions: { where: { statut: "PAYEE" } } },
  });
  if (!i) redirect("/catechese");
  const p = await getParametres();
  const reste = denierAttendu(p, i.categorie) - i.contributions.reduce((s, c) => s + c.montant, 0);
  if (reste < 100) redirect(`/catechese?erreur=${encodeURIComponent("Le denier de " + i.prenoms + " est déjà réglé.")}`);
  const c = await db.contribution.create({
    data: {
      numeroRecu: await nouveauNumeroRecu(),
      type: "DENIER_DU_CULTE",
      montant: reste - (reste % 5),
      annee: new Date().getUTCFullYear(),
      periode: `Catéchèse ${i.groupe.anneePastorale}`,
      nomDonateur: `${i.prenoms} ${i.nom}`,
      utilisateurId: u.id,
      cebId: u.cebId,
      inscriptionId: i.id,
    },
  });
  let url: string;
  try {
    url = await demarrerPaiementContribution(c.id);
  } catch (e) {
    console.error(e);
    redirect(`/catechese?erreur=${encodeURIComponent("Le service de paiement ne répond pas. Réessayez dans quelques minutes.")}`);
  }
  redirect(url);
}
