"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ModePaiement } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerConnexion, exigerRole, hacherMotDePasse, normaliserTelephone, ROLES_GESTION } from "@/lib/auth";
import { demarrerPaiementLoyer, marquerLoyerPaye, modeSimulation } from "@/lib/paiement";
import { moisPayablesLoyer, nouveauNumeroLoyer, situationLocations } from "@/lib/loyers";
import { cleMois, libelleMois } from "@/lib/redevances";
import { fcfa } from "@/lib/format";

const P = "/admin/locations";
const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const somme = (f: FormData, k: string) => Math.max(0, Math.round(Number(txt(f, k).replace(/\s/g, "")) || 0));
const mois = (f: FormData, k: string) => (/^\d{4}-\d{2}$/.test(txt(f, k)) ? txt(f, k) : null);
function fin(msg: string, erreur = false, ancre = ""): never {
  revalidatePath(P);
  revalidatePath("/admin/comptabilite");
  revalidatePath("/loyer");
  redirect(`${P}?${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}${ancre ? `#${ancre}` : ""}`);
}
async function compteDuTelephone(tel: string) {
  if (!tel) return null;
  return db.utilisateur.findUnique({ where: { telephone: normaliserTelephone(tel) } });
}

export async function enregistrerLocal(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const id = txt(form, "id");
  const data = { nom: txt(form, "nom"), description: txt(form, "description") || null, emplacement: txt(form, "emplacement") || null, loyer: somme(form, "loyer") };
  if (!data.nom) fin("Indiquez le nom du local (ex. Magasin n°3).", true);
  try {
    if (id) await db.local.update({ where: { id }, data: { ...data, actif: form.get("actif") === "on" } });
    else await db.local.create({ data });
  } catch {
    fin("Un local porte déjà ce nom.", true);
  }
  fin(id ? `${data.nom} mis à jour.` : `${data.nom} ajouté.`);
}

export async function nouvelleLocation(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const local = await db.local.findUnique({ where: { id: txt(form, "localId") } });
  if (!local) fin("Choisissez le local.", true);
  const locataire = txt(form, "locataire");
  const debut = mois(form, "debut") ?? cleMois();
  if (!locataire) fin("Indiquez le nom du locataire.", true);
  const occupe = await db.location.findFirst({ where: { localId: local.id, OR: [{ fin: null }, { fin: { gte: debut } }] } });
  if (occupe) fin(`${local.nom} est encore loué à ${occupe.locataire}. Indiquez d'abord la fin de son bail.`, true, local.id);
  const telephone = txt(form, "telephone") ? normaliserTelephone(txt(form, "telephone")) : null;
  const compte = await compteDuTelephone(telephone ?? "");
  await db.location.create({
    data: {
      localId: local.id, locataire, telephone, utilisateurId: compte?.id ?? null,
      activite: txt(form, "activite") || null, loyer: somme(form, "loyer") || local.loyer, caution: somme(form, "caution"), debut, notes: txt(form, "notes") || null,
    },
  });
  fin(`${local.nom} loué à ${locataire} à partir de ${libelleMois(debut)}.${compte ? " Le locataire a un compte : il verra ses loyers dans l'application." : ""}`, false, local.id);
}

/** Ouvre au locataire son propre écran (loyers, reçus, paiement), même s'il n'est pas paroissien. */
export async function creerAccesLocataire(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const l = await db.location.findUnique({ where: { id: txt(form, "id") } });
  if (!l) fin("Location introuvable.", true);
  const telephone = normaliserTelephone(txt(form, "telephone") || l.telephone || "");
  if (telephone.replace(/\D/g, "").length < 8) fin("Indiquez le numéro de téléphone du locataire.", true, l.localId);
  const existant = await db.utilisateur.findUnique({ where: { telephone } });
  if (existant) {
    await db.location.update({ where: { id: l.id }, data: { telephone, utilisateurId: existant.id } });
    fin(`${l.locataire} avait déjà un compte avec le ${telephone} : il voit maintenant ses loyers.`, false, l.localId);
  }
  const mdp = txt(form, "motDePasse");
  if (mdp.length < 6) fin("Choisissez un mot de passe d'au moins 6 caractères à donner au locataire.", true, l.localId);
  const u = await db.utilisateur.create({ data: { telephone, nom: l.locataire, prenoms: "", motDePasse: await hacherMotDePasse(mdp), roles: ["LOCATAIRE"] } });
  await db.location.update({ where: { id: l.id }, data: { telephone, utilisateurId: u.id } });
  fin(`Accès créé pour ${l.locataire} : il se connecte avec le ${telephone} et le mot de passe que vous lui avez choisi. Il ne verra que son loyer.`, false, l.localId);
}

export async function modifierLocation(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const l = await db.location.findUnique({ where: { id: txt(form, "id") }, include: { local: true } });
  if (!l) fin("Location introuvable.", true);
  const telephone = txt(form, "telephone") ? normaliserTelephone(txt(form, "telephone")) : null;
  const compte = await compteDuTelephone(telephone ?? "");
  const finBail = mois(form, "fin");
  if (finBail && finBail < l.debut) fin("La fin du bail ne peut pas être avant son début.", true, l.localId);
  await db.location.update({
    where: { id: l.id },
    data: { locataire: txt(form, "locataire") || l.locataire, telephone, utilisateurId: compte?.id ?? null, activite: txt(form, "activite") || null, loyer: somme(form, "loyer") || l.loyer, caution: somme(form, "caution"), fin: finBail, notes: txt(form, "notes") || null },
  });
  fin(finBail ? `Bail de ${l.locataire} terminé fin ${libelleMois(finBail)}.` : "Location mise à jour.", false, l.localId);
}

export async function encaisserLoyer(form: FormData) {
  const u = await exigerRole(ROLES_GESTION);
  const [l] = await situationLocations({ id: txt(form, "locationId") });
  if (!l) fin("Location introuvable.", true);
  const choisis = form.getAll("mois").map(String).filter((m) => moisPayablesLoyer(l).includes(m)).sort();
  if (!choisis.length) fin("Cochez les mois payés.", true, l.localId);
  const v = await db.versementLoyer.create({
    data: { numeroRecu: await nouveauNumeroLoyer(), locationId: l.id, mois: choisis, montant: choisis.length * l.loyer, statut: "PAYEE", modePaiement: (txt(form, "mode") || "ESPECES") as ModePaiement, payeLe: new Date(), saisiParId: u.id },
  });
  fin(`${l.local.nom} · ${l.locataire} : ${choisis.length} mois encaissé(s), ${fcfa(v.montant)} (reçu ${v.numeroRecu}).`, false, l.localId);
}

export async function annulerVersementLoyer(form: FormData) {
  await exigerRole(["ADMIN"]);
  await db.versementLoyer.update({ where: { id: txt(form, "id") }, data: { statut: "ANNULEE" } }).catch(() => null);
  fin("Versement annulé.");
}

/* ---- Le locataire paie depuis l'application ---- */

export async function payerLoyer(form: FormData) {
  const u = await exigerConnexion("/loyer");
  const retour = (m: string): never => redirect(`/loyer?erreur=${encodeURIComponent(m)}`);
  const [l] = await situationLocations({ id: txt(form, "locationId"), utilisateurId: u.id });
  if (!l) return retour("Location introuvable.");
  const choisis = form.getAll("mois").map(String).filter((m) => moisPayablesLoyer(l).includes(m)).sort();
  if (!choisis.length) return retour("Cochez au moins un mois à payer.");
  const v = await db.versementLoyer.create({ data: { numeroRecu: await nouveauNumeroLoyer(), locationId: l.id, mois: choisis, montant: choisis.length * l.loyer } });
  let url = "";
  try {
    url = await demarrerPaiementLoyer(v.id);
  } catch (e) {
    console.error(e);
    retour("Le service de paiement ne répond pas. Réessayez dans quelques minutes.");
  }
  redirect(url);
}

export async function payerLoyerSimulation(form: FormData) {
  const u = await exigerConnexion("/loyer");
  if (!modeSimulation()) redirect("/loyer");
  const v = await db.versementLoyer.findFirst({ where: { id: txt(form, "id"), statut: "EN_ATTENTE_PAIEMENT", location: { utilisateurId: u.id } } });
  if (!v) redirect("/loyer");
  const mode = txt(form, "mode") as ModePaiement;
  const tel = txt(form, "telephone");
  if (!["ORANGE_MONEY", "MTN_MOMO", "MOOV_MONEY", "WAVE"].includes(mode) || tel.replace(/\D/g, "").length < 8) {
    redirect(`/loyer/paiement/${v.id}?erreur=${encodeURIComponent("Choisissez un opérateur et indiquez votre numéro.")}`);
  }
  await marquerLoyerPaye(v.id, mode, tel);
  revalidatePath(P);
  redirect(`/loyer?ok=${encodeURIComponent(`Paiement reçu : ${fcfa(v.montant)} (reçu ${v.numeroRecu}). Merci.`)}`);
}
