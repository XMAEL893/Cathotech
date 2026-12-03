"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { StatutCatechumene, TypeSacrement } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerConnexion, exigerRole, ROLES_GESTION } from "@/lib/auth";
import { peutGererGroupe } from "@/lib/droits";
import { anneePastorale } from "@/lib/catechese";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const jour = (v: string) => (v ? new Date(`${v}T00:00:00Z`) : null);
function fin(chemin: string, msg: string, erreur = false): never {
  revalidatePath("/admin/catechese", "layout");
  revalidatePath("/catechese", "layout");
  redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}
/** Chemin des pages du groupe : espace secrétariat ou espace du catéchiste. */
const baseDe = (f: FormData) => (txt(f, "base") === "/catechese/groupe" ? "/catechese/groupe" : "/admin/catechese");
/** Vérifie que la personne connectée peut gérer ce groupe (équipe paroissiale ou catéchiste du groupe). */
async function exigerGroupe(groupeId: string) {
  const u = await exigerConnexion("/catechese");
  if (!(await peutGererGroupe(u, groupeId))) redirect("/catechese");
  return u;
}
const SACR: TypeSacrement[] = ["BAPTEME", "PREMIERE_COMMUNION", "CONFIRMATION", "MARIAGE"];
const STATUTS: StatutCatechumene[] = ["INSCRIT", "ADMIS", "SACREMENT_RECU", "ABANDON"];

export async function enregistrerGroupe(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const id = txt(form, "id");
  const sacr = txt(form, "sacrementVise") as TypeSacrement;
  const data = {
    nom: txt(form, "nom"),
    niveau: txt(form, "niveau"),
    sacrementVise: SACR.includes(sacr) ? sacr : null,
    catechistes: txt(form, "catechistes") || null,
    horaire: txt(form, "horaire") || null,
    lieu: txt(form, "lieu") || null,
    anneePastorale: txt(form, "anneePastorale") || anneePastorale(),
    actif: id ? form.get("actif") === "on" : true,
  };
  if (!data.nom || !data.niveau) fin("/admin/catechese", "Indiquez le nom et le niveau du groupe.", true);
  const g = id ? await db.groupeCatechese.update({ where: { id }, data }) : await db.groupeCatechese.create({ data });
  fin(`/admin/catechese/${g.id}`, id ? "Groupe modifié." : "Groupe créé.");
}

async function creerInscription(form: FormData, utilisateurId: string | null) {
  const groupe = await db.groupeCatechese.findFirst({ where: { id: txt(form, "groupeId"), actif: true } });
  if (!groupe || !txt(form, "nom") || !txt(form, "prenoms")) return null;
  return db.inscriptionCatechese.create({
    data: {
      groupeId: groupe.id,
      nom: txt(form, "nom"),
      prenoms: txt(form, "prenoms"),
      dateNaissance: jour(txt(form, "dateNaissance")),
      parent: txt(form, "parent") || null,
      telephone: txt(form, "telephone") || null,
      baptise: form.get("baptise") === "on",
      baptemeLieu: txt(form, "baptemeLieu") || null,
      utilisateurId,
    },
  });
}

export async function inscrireAuSecretariat(form: FormData) {
  await exigerGroupe(txt(form, "groupeId"));
  const base = baseDe(form);
  const i = await creerInscription(form, null);
  if (!i) fin(`${base}/${txt(form, "groupeId")}`, "Indiquez le nom et les prénoms.", true);
  fin(`${base}/${i.groupeId}`, `${i.prenoms} ${i.nom} est inscrit(e).`);
}

export async function inscrireEnfant(form: FormData) {
  const u = await exigerConnexion("/catechese");
  const i = await creerInscription(form, u.id);
  if (!i) redirect(`/catechese?erreur=${encodeURIComponent("Choisissez un groupe et indiquez le nom et les prénoms.")}`);
  redirect(`/catechese?ok=${encodeURIComponent(`${i.prenoms} est inscrit(e). Le catéchiste vous contactera.`)}`);
}

export async function changerStatutCatechumene(form: FormData) {
  const avant = await db.inscriptionCatechese.findUnique({ where: { id: txt(form, "id") } });
  if (!avant) redirect("/catechese");
  await exigerGroupe(avant.groupeId);
  const statut = txt(form, "statut") as StatutCatechumene;
  if (!STATUTS.includes(statut)) redirect("/catechese");
  const i = await db.inscriptionCatechese.update({ where: { id: avant.id }, data: { statut } });
  fin(`${baseDe(form)}/${i.groupeId}`, "Statut mis à jour.");
}

export async function creerSeance(form: FormData) {
  const groupeId = txt(form, "groupeId");
  await exigerGroupe(groupeId);
  const base = baseDe(form);
  const date = jour(txt(form, "date"));
  if (!date) fin(`${base}/${groupeId}`, "Indiquez la date de la séance.", true);
  const s = await db.seanceCatechese.create({ data: { groupeId, date, theme: txt(form, "theme") || null } });
  redirect(`${base}/${groupeId}/seance/${s.id}`);
}

export async function enregistrerPresences(form: FormData) {
  const seance = await db.seanceCatechese.findUniqueOrThrow({ where: { id: txt(form, "seanceId") }, include: { groupe: { include: { inscriptions: true } } } });
  await exigerGroupe(seance.groupeId);
  const presents = new Set(form.getAll("presents").map(String));
  await db.$transaction(
    seance.groupe.inscriptions
      .filter((i) => i.statut !== "ABANDON")
      .map((i) =>
        db.presenceCatechese.upsert({
          where: { seanceId_inscriptionId: { seanceId: seance.id, inscriptionId: i.id } },
          update: { present: presents.has(i.id) },
          create: { seanceId: seance.id, inscriptionId: i.id, present: presents.has(i.id) },
        }),
      ),
  );
  fin(`${baseDe(form)}/${seance.groupeId}`, `Présences enregistrées : ${presents.size} présent(s).`);
}
