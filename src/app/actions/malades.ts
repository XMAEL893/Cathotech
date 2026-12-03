"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exigerConnexion, exigerRole, ROLES_EQUIPE } from "@/lib/auth";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const jour = (v: string) => (v ? new Date(`${v}T00:00:00Z`) : null);
function fin(chemin: string, msg: string, erreur = false): never {
  revalidatePath("/admin/malades");
  redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}

export async function enregistrerMalade(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const id = txt(form, "id");
  const data = {
    nom: txt(form, "nom"),
    prenoms: txt(form, "prenoms"),
    telephone: txt(form, "telephone") || null,
    quartier: txt(form, "quartier") || null,
    lieu: txt(form, "lieu") || null,
    situation: txt(form, "situation") || null,
    cebId: txt(form, "cebId") || null,
  };
  if (!data.nom || !data.prenoms) fin("/admin/malades", "Indiquez le nom et les prénoms.", true);
  if (id) await db.malade.update({ where: { id }, data });
  else await db.malade.create({ data });
  fin("/admin/malades", id ? "Fiche mise à jour." : "Malade ajouté à la liste des visites.");
}

export async function changerEtatMalade(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  await db.malade.update({ where: { id: txt(form, "id") }, data: { actif: txt(form, "actif") === "1" } });
  fin("/admin/malades", txt(form, "actif") === "1" ? "Remis dans la liste des visites." : "Retiré de la liste des visites.");
}

export async function planifierVisite(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const date = jour(txt(form, "date"));
  if (!date) fin("/admin/malades", "Indiquez la date de la visite.", true);
  await db.visiteMalade.create({ data: { maladeId: txt(form, "maladeId"), date, visiteur: txt(form, "visiteur") || null } });
  fin("/admin/malades", "Visite planifiée.");
}

export async function compteRenduVisite(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  await db.visiteMalade.update({
    where: { id: txt(form, "id") },
    data: {
      faite: true,
      communion: form.get("communion") === "on",
      onction: form.get("onction") === "on",
      confession: form.get("confession") === "on",
      notes: txt(form, "notes") || null,
      visiteur: txt(form, "visiteur") || undefined,
    },
  });
  fin("/admin/malades", "Visite enregistrée.");
}

/** Un paroissien signale un malade à visiter. */
export async function signalerMalade(form: FormData) {
  const u = await exigerConnexion("/signaler-malade");
  const nom = txt(form, "nom");
  const prenoms = txt(form, "prenoms");
  if (!nom || !prenoms || !txt(form, "quartier")) redirect(`/signaler-malade?erreur=${encodeURIComponent("Indiquez le nom, les prénoms et où trouver la personne.")}`);
  await db.malade.create({
    data: {
      nom,
      prenoms,
      telephone: txt(form, "telephone") || null,
      quartier: txt(form, "quartier"),
      lieu: txt(form, "lieu") || null,
      situation: txt(form, "situation") || null,
      cebId: u.cebId,
      signalePar: `${u.prenoms} ${u.nom} (${u.telephone})`,
    },
  });
  redirect(`/signaler-malade?ok=1`);
}
