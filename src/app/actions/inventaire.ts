"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { EtatBien } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerRole, ROLES_GESTION } from "@/lib/auth";
import { LIBELLE_ETAT } from "@/lib/inventaire";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const entier = (f: FormData, k: string) => {
  const v = txt(f, k).replace(/\s/g, "");
  return v ? Math.max(0, Math.round(Number(v) || 0)) : null;
};
function fin(msg: string, erreur = false, extra = ""): never {
  revalidatePath("/admin/inventaire");
  redirect(`/admin/inventaire?${extra}${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}

export async function enregistrerBien(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const id = txt(form, "id");
  const etat = txt(form, "etat") as EtatBien;
  const acq = txt(form, "dateAcquisition");
  const data = {
    nom: txt(form, "nom"),
    categorie: txt(form, "categorie") || "Autre",
    quantite: Math.max(1, entier(form, "quantite") ?? 1),
    emplacement: txt(form, "emplacement") || null,
    etat: etat in LIBELLE_ETAT ? etat : "BON",
    valeur: entier(form, "valeur"),
    dateAcquisition: /^\d{4}-\d{2}-\d{2}$/.test(acq) ? new Date(`${acq}T00:00:00Z`) : null,
    origine: txt(form, "origine") || null,
    numeroSerie: txt(form, "numeroSerie") || null,
    notes: txt(form, "notes") || null,
  };
  if (!data.nom) fin("Indiquez le nom du bien.", true, id ? `modifier=${id}&` : "");
  if (id) {
    await db.bien.update({ where: { id }, data: { ...data, sorti: form.get("sorti") === "on" } });
    fin(`« ${data.nom} » mis à jour.`);
  }
  await db.bien.create({ data });
  fin(`« ${data.nom} » ajouté à l'inventaire.`);
}

export async function enregistrerCategoriesBiens(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const c = [...new Set(txt(form, "categories").split("\n").map((x) => x.trim()).filter(Boolean))].slice(0, 40);
  if (!c.length) fin("Indiquez au moins une catégorie.", true);
  await db.parametres.update({ where: { id: 1 }, data: { categoriesBiens: c } });
  fin("Catégories enregistrées.");
}
