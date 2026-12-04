"use server";

import { randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { db, getParametres } from "@/lib/db";
import { hacherMotDePasse, normaliserTelephone, ouvrirSession, verifierMotDePasse } from "@/lib/auth";
import { envoyerSms, smsConfigure } from "@/lib/notifications";

const P = "/mot-de-passe-oublie";
const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function aller(params: Record<string, string>): never {
  redirect(`${P}?${new URLSearchParams(params).toString()}`);
}

/** Étape 1 : envoie un code à 6 chiffres par SMS (valable 15 minutes). */
export async function demanderCode(form: FormData) {
  const telephone = normaliserTelephone(txt(form, "telephone"));
  if (telephone.replace(/\D/g, "").length < 8) aller({ erreur: "Indiquez votre numéro de téléphone." });
  if (!smsConfigure() && process.env.NODE_ENV === "production") aller({ erreur: "sms" });
  const u = await db.utilisateur.findUnique({ where: { telephone } });
  // Même réponse que le numéro ait un compte ou non, pour ne pas révéler qui est inscrit.
  if (u) {
    const recents = await db.codeReinitialisation.count({ where: { utilisateurId: u.id, creeLe: { gt: new Date(Date.now() - 3600e3) } } });
    if (recents >= 3) aller({ tel: telephone, erreur: "Trop de demandes. Réessayez dans une heure, ou adressez-vous au secrétariat." });
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await db.codeReinitialisation.updateMany({ where: { utilisateurId: u.id, utilise: false }, data: { utilise: true } });
    await db.codeReinitialisation.create({ data: { utilisateurId: u.id, codeHash: await hacherMotDePasse(code), expireLe: new Date(Date.now() + 15 * 60e3) } });
    const p = await getParametres();
    if (smsConfigure()) {
      await envoyerSms([u.telephone], `${p.nomParoisse} : votre code pour choisir un nouveau mot de passe est ${code}. Il expire dans 15 minutes. Ne le donnez à personne.`).catch((e) => console.error(e));
    } else {
      console.log(`[test, service SMS non configuré] code de réinitialisation pour ${u.telephone} : ${code}`);
    }
  }
  aller({ tel: telephone, ok: "Si ce numéro a un compte, un code vient de lui être envoyé par SMS." });
}

/** Étape 2 : vérifie le code et enregistre le nouveau mot de passe. */
export async function changerAvecCode(form: FormData) {
  const telephone = normaliserTelephone(txt(form, "telephone"));
  const code = txt(form, "code").replace(/\D/g, "");
  const mdp = String(form.get("motDePasse") ?? "");
  const erreur = (m: string): never => aller({ tel: telephone, erreur: m });
  if (mdp.length < 6) erreur("Le mot de passe doit faire au moins 6 caractères.");
  if (mdp !== String(form.get("confirmation") ?? "")) erreur("Les deux mots de passe ne sont pas identiques.");
  const u = await db.utilisateur.findUnique({ where: { telephone } });
  const c = u ? await db.codeReinitialisation.findFirst({ where: { utilisateurId: u.id, utilise: false, expireLe: { gt: new Date() } }, orderBy: { creeLe: "desc" } }) : null;
  if (!u || !c) return erreur("Code expiré ou inconnu. Demandez un nouveau code.");
  if (c.essais >= 5) {
    await db.codeReinitialisation.update({ where: { id: c.id }, data: { utilise: true } });
    erreur("Trop d'essais. Demandez un nouveau code.");
  }
  if (!(await verifierMotDePasse(code, c.codeHash))) {
    await db.codeReinitialisation.update({ where: { id: c.id }, data: { essais: { increment: 1 } } });
    erreur("Code incorrect.");
  }
  await db.$transaction([
    db.utilisateur.update({ where: { id: u.id }, data: { motDePasse: await hacherMotDePasse(mdp) } }),
    db.codeReinitialisation.update({ where: { id: c.id }, data: { utilise: true } }),
  ]);
  await ouvrirSession(u.id);
  redirect(`/?ok=${encodeURIComponent("Mot de passe changé. Vous êtes connecté.")}`);
}
