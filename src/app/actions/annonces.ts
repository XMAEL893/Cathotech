"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, getParametres } from "@/lib/db";
import { exigerConnexion, exigerRole, ROLES_GESTION } from "@/lib/auth";
import { peutGererCeb } from "@/lib/droits";
import { destinataires, envoyerPush, envoyerSms } from "@/lib/notifications";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function fin(msg: string, erreur = false): never {
  revalidatePath("/admin/annonces");
  revalidatePath("/");
  redirect(`/admin/annonces?${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}

/** Envoie une annonce par notification et/ou SMS et garde une trace de l'envoi. Renvoie un compte rendu lisible. */
async function diffuser(annonce: { id: string; titre: string; contenu: string }, cible: string, push: boolean, sms: boolean) {
  const pub = await destinataires(cible);
  const comptes: string[] = [];
  if (push) {
    const abos = await db.abonnementPush.findMany({ where: pub.utilisateurs === null ? {} : { utilisateurId: { in: pub.utilisateurs } } });
    const ok = await envoyerPush(abos, { titre: annonce.titre, corps: annonce.contenu, url: "/" });
    await db.envoiNotification.create({ data: { annonceId: annonce.id, canal: "PUSH", public: pub.libelle, destinataires: abos.length, reussis: ok } });
    comptes.push(`notification reçue sur ${ok} appareil(s)`);
  }
  if (sms) {
    const p = await getParametres();
    const texte = `${annonce.titre}\n${annonce.contenu}`.slice(0, 420) + `\n— ${p.nomParoisse}`;
    const r = await envoyerSms(pub.telephones, texte);
    await db.envoiNotification.create({ data: { annonceId: annonce.id, canal: "SMS", public: pub.libelle, destinataires: r.destinataires, reussis: r.reussis, simulation: r.simulation } });
    comptes.push(r.simulation ? `SMS non envoyés (service SMS pas encore configuré) : ${r.destinataires} numéro(s) concerné(s)` : `${r.reussis} SMS envoyé(s) sur ${r.destinataires}`);
  }
  return comptes.length ? ` (${pub.libelle} : ${comptes.join(" ; ")})` : "";
}

export async function publierAnnonce(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const titre = txt(form, "titre");
  const contenu = txt(form, "contenu");
  if (!titre || !contenu) fin("Indiquez un titre et un texte.", true);
  const exp = txt(form, "expireLe");
  const a = await db.annonce.create({ data: { titre, contenu, expireLe: exp ? new Date(`${exp}T23:59:59Z`) : null } });
  let compte = "";
  try {
    compte = await diffuser(a, txt(form, "cible") || "TOUS", form.get("push") === "on", form.get("sms") === "on");
  } catch (e) {
    console.error(e);
    fin("Annonce publiée, mais l'envoi des notifications a échoué. Réessayez avec « Envoyer à nouveau ».", true);
  }
  fin(`Annonce publiée${compte}.`);
}

export async function renvoyerAnnonce(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const a = await db.annonce.findUnique({ where: { id: txt(form, "id") } });
  if (!a) fin("Annonce introuvable.", true);
  const push = form.get("push") === "on";
  const sms = form.get("sms") === "on";
  if (!push && !sms) fin("Cochez au moins un moyen d'envoi.", true);
  let compte = "";
  try {
    compte = await diffuser(a, txt(form, "cible") || "TOUS", push, sms);
  } catch (e) {
    console.error(e);
    fin("L'envoi a échoué. Réessayez plus tard.", true);
  }
  fin(`Annonce envoyée${compte}.`);
}

export async function supprimerAnnonce(form: FormData) {
  await exigerRole(ROLES_GESTION);
  await db.annonce.delete({ where: { id: txt(form, "id") } }).catch(() => null);
  fin("Annonce supprimée.");
}

/** Message d'un responsable de CEB aux membres de sa CEB (notification sur téléphone, gratuite). */
export async function envoyerMessageCeb(form: FormData) {
  const u = await exigerConnexion("/");
  const cebId = txt(form, "cebId");
  const P = `/ceb/${cebId}`;
  const retourCeb = (msg: string, erreur = false): never => redirect(`${P}?${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
  if (!(await peutGererCeb(u, cebId))) redirect("/");
  const titre = txt(form, "titre");
  const corps = txt(form, "contenu");
  if (!titre || !corps) retourCeb("Indiquez un titre et un message.", true);
  const pub = await destinataires(`CEB:${cebId}`);
  const abos = await db.abonnementPush.findMany({ where: { utilisateurId: { in: pub.utilisateurs ?? [] } } });
  let ok = 0;
  try {
    ok = await envoyerPush(abos, { titre: `${pub.libelle} : ${titre}`, corps, url: "/" });
  } catch (e) {
    console.error(e);
    retourCeb("L'envoi a échoué. Réessayez plus tard.", true);
  }
  await db.envoiNotification.create({ data: { canal: "PUSH", public: `${pub.libelle} (par ${u.prenoms} ${u.nom})`, destinataires: abos.length, reussis: ok } });
  retourCeb(`Message reçu sur ${ok} téléphone(s). Les membres sans notification activée ne l'ont pas reçu : pensez aussi au groupe WhatsApp.`);
}
