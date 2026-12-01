import "server-only";
import type { ModePaiement } from "@prisma/client";
import { db } from "./db";

/**
 * Paiement des offrandes de messe.
 *
 * - Sans clés CinetPay (CINETPAY_API_KEY / CINETPAY_SITE_ID vides), l'application
 *   fonctionne en MODE SIMULATION : le paroissien passe par une page de paiement
 *   factice qui marque la demande comme payée. Utile pour tester avant d'ouvrir
 *   le compte marchand de la paroisse.
 * - Avec les clés, le paroissien est envoyé vers la page de paiement CinetPay
 *   (Orange Money, MTN MoMo, Moov Money, Wave), puis CinetPay prévient
 *   l'application via /api/paiement/notification.
 */

const API = "https://api-checkout.cinetpay.com/v2";

export function modeSimulation() {
  return !process.env.CINETPAY_API_KEY || !process.env.CINETPAY_SITE_ID;
}

export async function demarrerPaiement(demandeId: string): Promise<string> {
  const demande = await db.demandeMesse.findUniqueOrThrow({ where: { id: demandeId }, include: { type: true } });
  const transactionId = `${demande.reference}-${Date.now().toString(36)}`;
  await db.demandeMesse.update({ where: { id: demandeId }, data: { transactionId } });

  if (modeSimulation()) return `/messe/paiement/${demande.id}`;

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const res = await fetch(`${API}/payment`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      apikey: process.env.CINETPAY_API_KEY,
      site_id: process.env.CINETPAY_SITE_ID,
      transaction_id: transactionId,
      amount: demande.montant,
      currency: "XOF",
      description: `Offrande ${demande.type.nom} ${demande.reference}`.replace(/[^\w\s-]/g, ""),
      notify_url: `${appUrl}/api/paiement/notification`,
      return_url: `${appUrl}/messe/confirmation/${demande.id}`,
      channels: "MOBILE_MONEY",
      lang: "FR",
    }),
  });
  const json = await res.json().catch(() => null);
  const url = json?.data?.payment_url;
  if (!url) throw new Error(`CinetPay n'a pas renvoyé de lien de paiement (${json?.code ?? res.status} ${json?.message ?? ""})`);
  return url;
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

/** Vérifie auprès de CinetPay l'état d'une transaction et met la demande à jour. */
export async function verifierTransaction(transactionId: string) {
  const demande = await db.demandeMesse.findUnique({ where: { transactionId } });
  if (!demande || demande.statut !== "EN_ATTENTE_PAIEMENT") return demande;
  if (modeSimulation()) return demande;

  const res = await fetch(`${API}/payment/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      apikey: process.env.CINETPAY_API_KEY,
      site_id: process.env.CINETPAY_SITE_ID,
      transaction_id: transactionId,
    }),
  });
  const json = await res.json().catch(() => null);
  const data = json?.data;
  if (data?.status === "ACCEPTED" && Number(data.amount) >= demande.montant) {
    return marquerPayee(demande.id, MODES_CINETPAY[String(data.payment_method ?? "").toUpperCase()] ?? null);
  }
  return demande;
}

export async function marquerPayee(demandeId: string, mode: ModePaiement | null, telephone?: string) {
  return db.demandeMesse.update({
    where: { id: demandeId },
    data: { statut: "PAYEE", payeeLe: new Date(), modePaiement: mode ?? undefined, telephonePaiement: telephone },
  });
}

export async function nouvelleReference() {
  const annee = new Date().getFullYear();
  const n = await db.demandeMesse.count({ where: { reference: { startsWith: `MSE-${annee}-` } } });
  return `MSE-${annee}-${String(n + 1).padStart(4, "0")}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}
