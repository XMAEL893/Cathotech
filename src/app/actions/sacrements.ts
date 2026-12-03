"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { TypeSacrement } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerRole, ROLES_GESTION } from "@/lib/auth";
import { SACREMENTS, sacrementParType } from "@/lib/format";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;
const date = (f: FormData, k: string) => {
  const v = txt(f, k);
  if (!v) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return isNaN(d.getTime()) ? null : d;
};

async function prochainNumero(type: TypeSacrement, annee: number) {
  const prefixe = `${sacrementParType(type).prefixe}-${annee}-`;
  const dernier = await db.acteSacrement.findFirst({ where: { numero: { startsWith: prefixe } }, orderBy: { numero: "desc" } });
  const n = dernier ? Number(dernier.numero.slice(prefixe.length)) + 1 : 1;
  return `${prefixe}${String(n).padStart(4, "0")}`;
}

export async function enregistrerActe(form: FormData) {
  const u = await exigerRole(ROLES_GESTION);
  const id = txt(form, "id");
  const type = String(form.get("type")) as TypeSacrement;
  const s = SACREMENTS.find((x) => x.type === type);
  if (!s) redirect("/admin/sacrements");
  const dateCelebration = date(form, "dateCelebration");
  const nom = txt(form, "nom");
  const prenoms = txt(form, "prenoms");
  const retourErreur = (m: string): never =>
    redirect(`${id ? `/admin/sacrements/${id}?modifier=1&` : `/admin/sacrements/nouveau?registre=${s.slug}&`}erreur=${encodeURIComponent(m)}`);
  if (!dateCelebration) retourErreur("Indiquez la date de célébration.");
  if (!nom || !prenoms) retourErreur("Indiquez le nom et les prénoms.");
  if (type === "MARIAGE" && (!txt(form, "conjointNom") || !txt(form, "conjointPrenoms"))) retourErreur("Indiquez le nom et les prénoms de l'épouse.");

  const data = {
    type,
    dateCelebration: dateCelebration!,
    lieu: txt(form, "lieu"),
    celebrant: txt(form, "celebrant"),
    nom: nom!,
    prenoms: prenoms!,
    sexe: txt(form, "sexe"),
    dateNaissance: date(form, "dateNaissance"),
    lieuNaissance: txt(form, "lieuNaissance"),
    pere: txt(form, "pere"),
    mere: txt(form, "mere"),
    parrain: txt(form, "parrain"),
    marraine: txt(form, "marraine"),
    conjointNom: txt(form, "conjointNom"),
    conjointPrenoms: txt(form, "conjointPrenoms"),
    temoins: txt(form, "temoins"),
    dateDeces: date(form, "dateDeces"),
    notes: txt(form, "notes"),
  };

  let acteId = id;
  if (id) {
    await db.acteSacrement.update({ where: { id }, data });
  } else {
    // Le numéro suit l'année de célébration : B-2026-0001, B-2026-0002…
    for (let essai = 0; essai < 3 && !acteId; essai++) {
      try {
        const a = await db.acteSacrement.create({
          data: { ...data, numero: await prochainNumero(type, dateCelebration!.getUTCFullYear()), saisiParId: u.id },
        });
        acteId = a.id;
      } catch (e) {
        if (essai === 2) throw e;
      }
    }
  }
  revalidatePath("/admin/sacrements");
  redirect(`/admin/sacrements/${acteId}?ok=${encodeURIComponent(id ? "Acte modifié." : "Acte enregistré dans le registre.")}`);
}

export async function supprimerActe(form: FormData) {
  await exigerRole(["ADMIN"]);
  const id = String(form.get("id"));
  const a = await db.acteSacrement.delete({ where: { id } }).catch(() => null);
  redirect(`/admin/sacrements?registre=${a ? sacrementParType(a.type).slug : ""}`);
}
