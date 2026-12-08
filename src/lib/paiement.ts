import "server-only";
import type { ModePaiement } from "@prisma/client";
import { db } from "./db";

/**
 * Paiements Mobile Money : offrandes de messe, dîme, denier du culte, dons et extraits d'actes.
 *
 * - Sans clés CinetPay (CINETPAY_API_KEY / CINETPAY_SITE_ID vides), l'application
 *   fonctionne en MODE SIMULATION : le paroissien passe par une page de paiement
 *   factice qui marque le paiement comme reçu. Utile pour tester avant d'ouvrir
 *   le compte marchand de la paroisse.
 * - Avec les clés, le paroissien est envoyé vers la page de paiement CinetPay
 *   (Orange Money, MTN MoMo, Moov Money, Wave), puis CinetPay prévient
 *   l'application via /api/paiement/notification.
 */

const API = "https://api-checkout.cinetpay.com/v2";

export function modeSimulation() {
  return !process.env.CINETPAY_API_KEY || !process.env.CINETPAY_SITE_ID;
}

async function lienCinetPay(transactionId: string, montant: number, description: string, retour: string) {
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const res = await fetch(`${API}/payment`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      apikey: process.env.CINETPAY_API_KEY,
      site_id: process.env.CINETPAY_SITE_ID,
      transaction_id: transactionId,
      amount: montant,
      currency: "XOF",
      description: description.normalize("NFD").replace(/[^\w\s-]/g, ""),
      notify_url: `${appUrl}/api/paiement/notification`,
      return_url: `${appUrl}${retour}`,
      channels: "MOBILE_MONEY",
      lang: "FR",
    }),
  });
  const json = await res.json().catch(() => null);
  const url = json?.data?.payment_url;
  if (!url) throw new Error(`CinetPay n'a pas renvoyé de lien de paiement (${json?.code ?? res.status} ${json?.message ?? ""})`);
  return url as string;
}

export async function demarrerPaiement(demandeId: string): Promise<string> {
  const demande = await db.demandeMesse.findUniqueOrThrow({ where: { id: demandeId }, include: { type: true } });
  const transactionId = `${demande.reference}-${Date.now().toString(36)}`;
  await db.demandeMesse.update({ where: { id: demandeId }, data: { transactionId } });
  if (modeSimulation()) return `/messe/paiement/${demande.id}`;
  return lienCinetPay(transactionId, demande.montant, `Offrande ${demande.type.nom} ${demande.reference}`, `/messe/confirmation/${demande.id}`);
}

export async function demarrerPaiementContribution(id: string): Promise<string> {
  const c = await db.contribution.findUniqueOrThrow({ where: { id } });
  const transactionId = `${c.numeroRecu}-${Date.now().toString(36)}`;
  await db.contribution.update({ where: { id }, data: { transactionId } });
  if (modeSimulation()) return `/offrandes/paiement/${c.id}`;
  return lienCinetPay(transactionId, c.montant, `Contribution ${c.numeroRecu}`, `/offrandes/recu/${c.id}`);
}

export async function demarrerPaiementExtrait(id: string): Promise<string> {
  const e = await db.demandeExtrait.findUniqueOrThrow({ where: { id } });
  const transactionId = `${e.reference}-${Date.now().toString(36)}`;
  await db.demandeExtrait.update({ where: { id }, data: { transactionId } });
  if (modeSimulation()) return `/extraits/paiement/${e.id}`;
  return lienCinetPay(transactionId, e.montant, `Extrait ${e.reference}`, `/extraits?ref=${e.id}`);
}

export async function demarrerPaiementVersement(id: string): Promise<string> {
  const v = await db.versementMouvement.findUniqueOrThrow({ where: { id }, include: { mouvement: true } });
  const transactionId = `${v.numeroRecu}-${Date.now().toString(36)}`;
  await db.versementMouvement.update({ where: { id }, data: { transactionId } });
  if (modeSimulation()) return `/mouvements/${v.mouvementId}/paiement/${v.id}`;
  return lienCinetPay(transactionId, v.montant, `Contribution ${v.mouvement.nom}`, `/mouvements/${v.mouvementId}?ok=${encodeURIComponent("Paiement en cours de vérification.")}`);
}

export async function marquerVersementPaye(id: string, mode: ModePaiement | null, telephone?: string) {
  return db.versementMouvement.update({ where: { id }, data: { statut: "PAYEE", payeLe: new Date(), modePaiement: mode ?? undefined, telephonePaiement: telephone } });
}

export async function demarrerPaiementLoyer(id: string): Promise<string> {
  const v = await db.versementLoyer.findUniqueOrThrow({ where: { id }, include: { location: { include: { local: true } } } });
  const transactionId = `${v.numeroRecu}-${Date.now().toString(36)}`;
  await db.versementLoyer.update({ where: { id }, data: { transactionId } });
  if (modeSimulation()) return `/loyer/paiement/${v.id}`;
  return lienCinetPay(transactionId, v.montant, `Loyer ${v.location.local.nom}`, `/loyer?ok=${encodeURIComponent("Paiement en cours de vérification.")}`);
}

export async function marquerLoyerPaye(id: string, mode: ModePaiement | null, telephone?: string) {
  return db.versementLoyer.update({ where: { id }, data: { statut: "PAYEE", payeLe: new Date(), modePaiement: mode ?? undefined, telephonePaiement: telephone } });
}

const MODES_CINETPAY: Record<string, ModePaiement> = {
  OM: "ORANGE_MONEY",
  OMCIV2: "ORANGE_MONEY",
  MOMO: "MTN_MOMO",
  MOMOCI: "MTN_MOMO",
  FLOOZ: "MOOV_MONEY",
  MOOVCI: "MOOV_MONEY",
  WAVE: "WAVE",
  WAVECI: "WAVE",
};

/** Vérifie auprès de CinetPay l'état d'une transaction et met à jour la demande ou la contribution. */
export async function verifierTransaction(transactionId: string) {
  const demande = await db.demandeMesse.findUnique({ where: { transactionId } });
  const contribution = demande ? null : await db.contribution.findUnique({ where: { transactionId } });
  const extrait = demande || contribution ? null : await db.demandeExtrait.findUnique({ where: { transactionId } });
  const versement = demande || contribution || extrait ? null : await db.versementMouvement.findUnique({ where: { transactionId } });
  const loyer = demande || contribution || extrait || versement ? null : await db.versementLoyer.findUnique({ where: { transactionId } });
  const cible = demande ?? contribution ?? extrait ?? versement ?? loyer;
  if (!cible || cible.statut !== "EN_ATTENTE_PAIEMENT" || modeSimulation()) return;

  const res = await fetch(`${API}/payment/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ apikey: process.env.CINETPAY_API_KEY, site_id: process.env.CINETPAY_SITE_ID, transaction_id: transactionId }),
  });
  const data = (await res.json().catch(() => null))?.data;
  if (data?.status !== "ACCEPTED" || Number(data.amount) < cible.montant) return;
  const mode = MODES_CINETPAY[String(data.payment_method ?? "").toUpperCase()] ?? null;
  if (demande) await marquerPayee(demande.id, mode);
  else if (contribution) await marquerContributionPayee(contribution.id, mode);
  else if (extrait) await marquerExtraitPaye(extrait.id, mode);
  else if (versement) await marquerVersementPaye(versement.id, mode);
  else if (loyer) await marquerLoyerPaye(loyer.id, mode);
}

export async function marquerPayee(demandeId: string, mode: ModePaiement | null, telephone?: string) {
  return db.demandeMesse.update({
    where: { id: demandeId },
    data: { statut: "PAYEE", payeeLe: new Date(), modePaiement: mode ?? undefined, telephonePaiement: telephone },
  });
}

export async function marquerContributionPayee(id: string, mode: ModePaiement | null, telephone?: string) {
  return db.contribution.update({
    where: { id },
    data: { statut: "PAYEE", payeeLe: new Date(), modePaiement: mode ?? undefined, telephonePaiement: telephone },
  });
}

export async function marquerExtraitPaye(id: string, mode: ModePaiement | null, telephone?: string) {
  return db.demandeExtrait.update({
    where: { id },
    data: { statut: "A_PREPARER", payeeLe: new Date(), modePaiement: mode ?? undefined, telephonePaiement: telephone },
  });
}

export async function nouvelleReferenceExtrait() {
  const annee = new Date().getFullYear();
  const n = await db.demandeExtrait.count({ where: { reference: { startsWith: `EXT-${annee}-` } } });
  return `EXT-${annee}-${String(n + 1).padStart(4, "0")}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
}

export async function nouvelleReference() {
  const annee = new Date().getFullYear();
  const n = await db.demandeMesse.count({ where: { reference: { startsWith: `MSE-${annee}-` } } });
  return `MSE-${annee}-${String(n + 1).padStart(4, "0")}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

export async function nouveauNumeroRecu() {
  const annee = new Date().getFullYear();
  const n = await db.contribution.count({ where: { numeroRecu: { startsWith: `R-${annee}-` } } });
  return `R-${annee}-${String(n + 1).padStart(5, "0")}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
}
