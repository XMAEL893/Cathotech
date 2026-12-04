"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ModePaiement, TypeSacrement } from "@prisma/client";
import { db, getParametres } from "@/lib/db";
import { exigerConnexion, exigerRole, ROLES_EQUIPE, ROLES_GESTION } from "@/lib/auth";
import { demarrerPaiementExtrait, marquerExtraitPaye, modeSimulation, nouvelleReferenceExtrait } from "@/lib/paiement";
import { notifierUtilisateur } from "@/lib/notifications";
import { SACREMENTS, sacrementParType } from "@/lib/format";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const MODES: ModePaiement[] = ["ORANGE_MONEY", "MTN_MOMO", "MOOV_MONEY", "WAVE"];
function retourParoissien(msg: string, erreur = false): never {
  redirect(`/extraits?${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}
function fin(msg: string, erreur = false, vue = ""): never {
  revalidatePath("/admin/extraits");
  revalidatePath("/extraits");
  redirect(`/admin/extraits?${vue ? `vue=${vue}&` : ""}${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}

export async function demanderExtrait(form: FormData) {
  const u = await exigerConnexion("/extraits");
  const type = txt(form, "type") as TypeSacrement;
  const nom = txt(form, "nom");
  const prenoms = txt(form, "prenoms");
  if (!SACREMENTS.some((s) => s.type === type)) retourParoissien("Choisissez le sacrement.", true);
  if (!nom || !prenoms) retourParoissien("Indiquez le nom et les prénoms de la personne concernée.", true);
  const copies = Math.min(10, Math.max(1, Math.round(Number(txt(form, "copies")) || 1)));
  const p = await getParametres();
  const montant = p.tarifExtrait * copies;
  const naissance = txt(form, "dateNaissance");
  const e = await db.demandeExtrait.create({
    data: {
      reference: await nouvelleReferenceExtrait(),
      type,
      nom: nom.toUpperCase(),
      prenoms,
      dateNaissance: naissance ? new Date(`${naissance}T00:00:00Z`) : null,
      pere: txt(form, "pere") || null,
      mere: txt(form, "mere") || null,
      dateSacrement: txt(form, "dateSacrement") || null,
      lieuSacrement: txt(form, "lieuSacrement") || null,
      motif: txt(form, "motif") || null,
      copies,
      montant,
      statut: montant > 0 ? "EN_ATTENTE_PAIEMENT" : "A_PREPARER",
      demandeur: `${u.prenoms} ${u.nom}`,
      telephone: u.telephone,
      utilisateurId: u.id,
    },
  });
  if (montant === 0) retourParoissien("Demande envoyée. Vous serez prévenu quand l'extrait sera prêt.");
  let url: string;
  try {
    url = await demarrerPaiementExtrait(e.id);
  } catch (err) {
    console.error(err);
    retourParoissien("Demande enregistrée, mais le service de paiement ne répond pas. Réessayez le paiement dans quelques minutes.", true);
  }
  redirect(url);
}

export async function reprendrePaiementExtrait(form: FormData) {
  const u = await exigerConnexion("/extraits");
  const e = await db.demandeExtrait.findFirst({ where: { id: txt(form, "id"), utilisateurId: u.id, statut: "EN_ATTENTE_PAIEMENT" } });
  if (!e) redirect("/extraits");
  let url: string;
  try {
    url = await demarrerPaiementExtrait(e.id);
  } catch (err) {
    console.error(err);
    retourParoissien("Le service de paiement ne répond pas. Réessayez dans quelques minutes.", true);
  }
  redirect(url);
}

export async function payerExtraitSimulation(form: FormData) {
  const u = await exigerConnexion("/extraits");
  if (!modeSimulation()) redirect("/extraits");
  const id = txt(form, "id");
  const mode = txt(form, "mode") as ModePaiement;
  const tel = txt(form, "telephone");
  const e = await db.demandeExtrait.findFirst({ where: { id, utilisateurId: u.id, statut: "EN_ATTENTE_PAIEMENT" } });
  if (!e) redirect("/extraits");
  if (!MODES.includes(mode) || tel.replace(/\D/g, "").length < 8) {
    redirect(`/extraits/paiement/${id}?erreur=${encodeURIComponent("Choisissez un opérateur et indiquez votre numéro.")}`);
  }
  await marquerExtraitPaye(id, mode, tel);
  retourParoissien("Paiement reçu. Le secrétariat prépare votre extrait ; vous serez prévenu quand il sera prêt.");
}

export async function annulerMonExtrait(form: FormData) {
  const u = await exigerConnexion("/extraits");
  await db.demandeExtrait.updateMany({ where: { id: txt(form, "id"), utilisateurId: u.id, statut: "EN_ATTENTE_PAIEMENT" }, data: { statut: "ANNULE" } });
  retourParoissien("Demande annulée.");
}

/* ---- Secrétariat ---- */

export async function traiterExtrait(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const vue = txt(form, "vue");
  const e = await db.demandeExtrait.findUnique({ where: { id: txt(form, "id") } });
  if (!e) fin("Demande introuvable.", true, vue);
  const action = txt(form, "action");
  const note = txt(form, "note") || e.note;
  const s = sacrementParType(e.type).libelle.toLowerCase();
  const qui = `${e.prenoms} ${e.nom}`;
  if (action === "relier") {
    const acteId = txt(form, "acteId");
    if (!acteId || !(await db.acteSacrement.findUnique({ where: { id: acteId } }))) fin("Choisissez l'acte du registre.", true, vue);
    await db.demandeExtrait.update({ where: { id: e.id }, data: { acteId } });
    fin(`Acte relié à la demande ${e.reference}. Vous pouvez imprimer l'extrait.`, false, vue);
  }
  if (action === "pret") {
    await db.demandeExtrait.update({ where: { id: e.id }, data: { statut: "PRET", note, traiteLe: new Date() } });
    await notifierUtilisateur(e.utilisateurId, { titre: "Votre extrait est prêt", corps: `Extrait de ${s} de ${qui} : à retirer au secrétariat (réf. ${e.reference}).${note ? ` ${note}` : ""}`, url: "/extraits" });
    fin(`Extrait de ${qui} marqué prêt. Le demandeur est prévenu.`, false, vue);
  }
  if (action === "retire") {
    await db.demandeExtrait.update({ where: { id: e.id }, data: { statut: "RETIRE", traiteLe: new Date() } });
    fin(`Extrait de ${qui} retiré.`, false, vue);
  }
  if (action === "introuvable") {
    if (!txt(form, "note")) fin("Expliquez au demandeur pourquoi l'acte est introuvable (dans la case « Message »).", true, vue);
    await db.demandeExtrait.update({ where: { id: e.id }, data: { statut: "INTROUVABLE", note, traiteLe: new Date() } });
    await notifierUtilisateur(e.utilisateurId, { titre: "Extrait : acte introuvable", corps: `${qui} : ${note}`, url: "/extraits" });
    fin(`Demande ${e.reference} marquée « acte introuvable ». Le demandeur est prévenu.`, false, vue);
  }
  if (action === "encaisser" && e.statut === "EN_ATTENTE_PAIEMENT") {
    await exigerRole(ROLES_GESTION);
    await marquerExtraitPaye(e.id, "ESPECES");
    revalidatePath("/admin/comptabilite");
    fin(`Paiement en espèces enregistré pour ${e.reference}.`, false, vue);
  }
  if (action === "annuler") {
    await db.demandeExtrait.update({ where: { id: e.id }, data: { statut: "ANNULE", note, traiteLe: new Date() } });
    fin(`Demande ${e.reference} annulée.`, false, vue);
  }
  fin("Action inconnue.", true, vue);
}

export async function enregistrerTarifExtrait(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const t = Math.max(0, Math.round(Number(txt(form, "tarifExtrait").replace(/\s/g, "")) || 0));
  if (t > 0 && (t < 100 || t % 5 !== 0)) fin("Le prix doit être 0 (gratuit) ou au moins 100 F CFA, multiple de 5.", true);
  await db.parametres.update({ where: { id: 1 }, data: { tarifExtrait: t } });
  fin(t ? "Prix de l'extrait enregistré." : "Les extraits sont maintenant gratuits.");
}
