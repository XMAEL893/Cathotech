"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { ecranAccueil } from "@/lib/garde";
import { fermerSession, hacherMotDePasse, normaliserTelephone, ouvrirSession, verifierMotDePasse } from "@/lib/auth";

export type EtatForm = { erreur?: string; ok?: string } | undefined;

function cheminSur(retour: FormDataEntryValue | null) {
  const r = String(retour ?? "/");
  return r.startsWith("/") && !r.startsWith("//") ? r : "/";
}

export async function seConnecter(_: EtatForm, form: FormData): Promise<EtatForm> {
  const telephone = normaliserTelephone(String(form.get("telephone") ?? ""));
  const mdp = String(form.get("motDePasse") ?? "");
  const u = await db.utilisateur.findUnique({ where: { telephone } });
  if (!u || !(await verifierMotDePasse(mdp, u.motDePasse))) {
    return { erreur: "Numéro ou mot de passe incorrect." };
  }
  await ouvrirSession(u.id);
  const retour = cheminSur(form.get("retour"));
  // Sans destination précise, chacun arrive sur son écran (catéchiste, CEB, service, locataire…).
  redirect(retour === "/" ? await ecranAccueil(u.id) : retour);
}

export async function sInscrire(_: EtatForm, form: FormData): Promise<EtatForm> {
  const telephone = normaliserTelephone(String(form.get("telephone") ?? ""));
  const nom = String(form.get("nom") ?? "").trim();
  const prenoms = String(form.get("prenoms") ?? "").trim();
  const mdp = String(form.get("motDePasse") ?? "");
  const cebId = String(form.get("cebId") ?? "") || null;
  if (!nom || !prenoms) return { erreur: "Indiquez votre nom et vos prénoms." };
  if (telephone.replace(/\D/g, "").length < 8) return { erreur: "Le numéro de téléphone semble incomplet." };
  if (mdp.length < 6) return { erreur: "Le mot de passe doit faire au moins 6 caractères." };
  if (await db.utilisateur.findUnique({ where: { telephone } })) {
    return { erreur: "Un compte existe déjà avec ce numéro. Connectez-vous." };
  }
  const u = await db.utilisateur.create({
    data: { telephone, nom, prenoms, motDePasse: await hacherMotDePasse(mdp), cebId, roles: ["PAROISSIEN"] },
  });
  await ouvrirSession(u.id);
  redirect(cheminSur(form.get("retour")));
}

export async function seDeconnecter() {
  await fermerSession();
  redirect("/");
}
