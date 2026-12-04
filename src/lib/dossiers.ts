import type { StatutDossierMariage, StatutFunerailles } from "@prisma/client";
import { db } from "@/lib/db";

export const LIBELLE_STATUT_MARIAGE: Record<StatutDossierMariage, string> = {
  DEMANDE: "Demande reçue",
  EN_PREPARATION: "En préparation",
  BANS_PUBLIES: "Bans publiés",
  PRET: "Dossier complet",
  CELEBRE: "Mariage célébré",
  ANNULE: "Annulé",
};
export const CLASSE_STATUT_MARIAGE: Record<StatutDossierMariage, string> = {
  DEMANDE: "pill pill-attente",
  EN_PREPARATION: "pill pill-attente",
  BANS_PUBLIES: "pill pill-attente",
  PRET: "pill pill-ok",
  CELEBRE: "pill pill-ok",
  ANNULE: "pill pill-neutre",
};
export const LIBELLE_STATUT_FUNERAILLES: Record<StatutFunerailles, string> = {
  DEMANDE: "Demande reçue",
  CONFIRMEES: "Confirmées",
  CELEBREES: "Célébrées",
  ANNULEES: "Annulées",
};
export const CLASSE_STATUT_FUNERAILLES: Record<StatutFunerailles, string> = {
  DEMANDE: "pill pill-attente",
  CONFIRMEES: "pill pill-ok",
  CELEBREES: "pill pill-neutre",
  ANNULEES: "pill pill-neutre",
};

export async function nouvelleReferenceDossier(prefixe: "MAR" | "FUN") {
  const annee = new Date().getUTCFullYear();
  const debut = `${prefixe}-${annee}-`;
  const n = prefixe === "MAR"
    ? await db.dossierMariage.count({ where: { reference: { startsWith: debut } } })
    : await db.dossierFunerailles.count({ where: { reference: { startsWith: debut } } });
  return `${debut}${String(n + 1).padStart(3, "0")}`;
}
