"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ModePaiement } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerConnexion, exigerRole, ROLES_GESTION } from "@/lib/auth";
import { peutGererMouvement } from "@/lib/mouvements";
import { demarrerPaiementVersement, marquerVersementPaye, modeSimulation } from "@/lib/paiement";
import { fcfa } from "@/lib/format";
import { cleMois, libelleMois, moisPayables, nouveauNumeroVersement, situationMouvements, TYPES_GROUPE } from "@/lib/redevances";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const somme = (f: FormData, k: string) => Math.max(0, Math.round(Number(txt(f, k).replace(/\s/g, "")) || 0));
function fin(msg: string, erreur = false, annee = ""): never {
  revalidatePath("/admin/redevances");
  revalidatePath("/admin/comptabilite");
  redirect(`/admin/redevances?${annee ? `annee=${annee}&` : ""}${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}

/** Montant mensuel, type et mois de départ de chaque groupe. */
export async function reglerRedevance(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const id = txt(form, "id");
  const m = await db.mouvement.findUnique({ where: { id } });
  if (!m) fin("Groupe introuvable.", true);
  const redevance = somme(form, "redevance");
  const depuis = /^\d{4}-\d{2}$/.test(txt(form, "depuis")) ? txt(form, "depuis") : null;
  const type = TYPES_GROUPE.includes(txt(form, "type")) ? txt(form, "type") : m.type;
  await db.mouvement.update({ where: { id }, data: { type, redevance, redevanceDepuis: redevance > 0 ? depuis ?? m.redevanceDepuis ?? cleMois() : m.redevanceDepuis } });
  fin(`${m.nom} : ${redevance ? `${fcfa(redevance)} par mois` : "aucune contribution"}.`);
}

/** Même montant pour tous les groupes d'un type (ou tous). */
export async function appliquerRedevance(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const redevance = somme(form, "redevance");
  const type = txt(form, "type");
  const depuis = /^\d{4}-\d{2}$/.test(txt(form, "depuis")) ? txt(form, "depuis") : cleMois();
  const r = await db.mouvement.updateMany({ where: { actif: true, ...(type ? { type } : {}) }, data: { redevance, redevanceDepuis: depuis } });
  fin(`${r.count} groupe(s) : ${fcfa(redevance)} par mois à partir de ${libelleMois(depuis)}.`);
}

function moisChoisis(form: FormData, payables: string[]) {
  return form.getAll("mois").map(String).filter((x) => payables.includes(x)).sort();
}

/** Le secrétariat enregistre un versement reçu au bureau. */
export async function encaisserVersement(form: FormData) {
  const u = await exigerRole(ROLES_GESTION);
  const [s] = await situationMouvements([txt(form, "mouvementId")]);
  if (!s) fin("Groupe introuvable.", true);
  const mois = moisChoisis(form, moisPayables(s));
  if (!mois.length) fin("Cochez les mois payés.", true);
  const mode = (txt(form, "mode") || "ESPECES") as ModePaiement;
  const v = await db.versementMouvement.create({
    data: { numeroRecu: await nouveauNumeroVersement(), mouvementId: s.id, mois, montant: mois.length * s.redevance, statut: "PAYEE", modePaiement: mode, payeLe: new Date(), utilisateurId: u.id },
  });
  fin(`${s.nom} : ${mois.length} mois encaissé(s), ${fcfa(v.montant)} (reçu ${v.numeroRecu}).`);
}

export async function annulerVersement(form: FormData) {
  await exigerRole(["ADMIN"]);
  await db.versementMouvement.update({ where: { id: txt(form, "id") }, data: { statut: "ANNULEE" } }).catch(() => null);
  fin("Versement annulé.");
}

/* ---- Le responsable du groupe paie en ligne ---- */

export async function payerVersement(form: FormData) {
  const mouvementId = txt(form, "mouvementId");
  const u = await exigerConnexion(`/mouvements/${mouvementId}`);
  if (!(await peutGererMouvement(u, mouvementId))) redirect("/");
  const retour = (m: string): never => redirect(`/mouvements/${mouvementId}?erreur=${encodeURIComponent(m)}`);
  const [s] = await situationMouvements([mouvementId]);
  const mois = moisChoisis(form, moisPayables(s));
  if (!mois.length) return retour("Cochez au moins un mois à payer.");
  const v = await db.versementMouvement.create({ data: { numeroRecu: await nouveauNumeroVersement(), mouvementId, mois, montant: mois.length * s.redevance, utilisateurId: u.id } });
  let url = "";
  try {
    url = await demarrerPaiementVersement(v.id);
  } catch (e) {
    console.error(e);
    retour("Le service de paiement ne répond pas. Réessayez dans quelques minutes.");
  }
  redirect(url);
}

export async function payerVersementSimulation(form: FormData) {
  const u = await exigerConnexion("/mouvements");
  if (!modeSimulation()) redirect("/mouvements");
  const v = await db.versementMouvement.findFirst({ where: { id: txt(form, "id"), utilisateurId: u.id, statut: "EN_ATTENTE_PAIEMENT" } });
  if (!v) redirect("/mouvements");
  const mode = txt(form, "mode") as ModePaiement;
  const tel = txt(form, "telephone");
  if (!["ORANGE_MONEY", "MTN_MOMO", "MOOV_MONEY", "WAVE"].includes(mode) || tel.replace(/\D/g, "").length < 8) {
    redirect(`/mouvements/${v.mouvementId}/paiement/${v.id}?erreur=${encodeURIComponent("Choisissez un opérateur et indiquez votre numéro.")}`);
  }
  await marquerVersementPaye(v.id, mode, tel);
  revalidatePath("/admin/redevances");
  redirect(`/mouvements/${v.mouvementId}?ok=${encodeURIComponent(`Paiement reçu : ${fcfa(v.montant)} versés à la paroisse (reçu ${v.numeroRecu}).`)}`);
}
