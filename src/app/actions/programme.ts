"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { CategorieEvenement } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerRole, ROLES_GESTION } from "@/lib/auth";

const CATS: CategorieEvenement[] = ["MESSE", "CELEBRATION", "ACTIVITE", "RETRAITE", "FETE", "AUTRE"];
const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

// Les heures saisies sont celles d'Abidjan (UTC+0), on les enregistre telles quelles.
const dateHeure = (v: string) => (v ? new Date(`${v}:00Z`) : null);

export async function ajouterEvenement(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const titre = txt(form, "titre");
  const debut = dateHeure(txt(form, "debut"));
  const fin = dateHeure(txt(form, "fin"));
  const categorie = (CATS.includes(txt(form, "categorie") as CategorieEvenement) ? txt(form, "categorie") : "ACTIVITE") as CategorieEvenement;
  if (!titre || !debut || isNaN(debut.getTime())) redirect(`/admin/programme?erreur=${encodeURIComponent("Indiquez un titre et une date de début.")}`);
  const repetitions = Math.min(52, Math.max(1, Number(txt(form, "repetitions")) || 1));
  const duree = fin && !isNaN(fin.getTime()) ? fin.getTime() - debut.getTime() : null;
  const data = Array.from({ length: repetitions }, (_, i) => {
    const d = new Date(debut.getTime() + i * 7 * 86400000);
    return {
      titre,
      description: txt(form, "description") || null,
      lieu: txt(form, "lieu") || null,
      categorie,
      debut: d,
      fin: duree !== null && duree >= 0 ? new Date(d.getTime() + duree) : null,
    };
  });
  await db.evenement.createMany({ data });
  revalidatePath("/", "layout");
  redirect(`/admin/programme?ok=${encodeURIComponent(repetitions > 1 ? `${repetitions} dates ajoutées au programme.` : "Ajouté au programme.")}`);
}

export async function supprimerEvenement(form: FormData) {
  await exigerRole(ROLES_GESTION);
  await db.evenement.delete({ where: { id: txt(form, "id") } }).catch(() => null);
  revalidatePath("/", "layout");
  redirect("/admin/programme");
}
