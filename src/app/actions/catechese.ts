"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { DecisionFinAnnee, StatutCatechumene, TypeSacrement } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerConnexion, exigerRole, ROLES_GESTION } from "@/lib/auth";
import { peutGererGroupe } from "@/lib/droits";
import { anneePastorale, anneeSuivante, CATEGORIES_CATE, categorieParAge, type CategorieCate, niveauSuivant } from "@/lib/catechese";
import { nouveauNumeroRecu } from "@/lib/paiement";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const jour = (v: string) => (v ? new Date(`${v}T00:00:00Z`) : null);
function fin(chemin: string, msg: string, erreur = false): never {
  revalidatePath("/admin/catechese", "layout");
  revalidatePath("/catechese", "layout");
  redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}
const categorieChoisie = (f: FormData): CategorieCate | null => (CATEGORIES_CATE.includes(txt(f, "categorie") as CategorieCate) ? (txt(f, "categorie") as CategorieCate) : null);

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
      categorie: categorieChoisie(form) ?? categorieParAge(jour(txt(form, "dateNaissance"))),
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
  const categorie = categorieChoisie(form);
  const i = await db.inscriptionCatechese.update({ where: { id: avant.id }, data: { statut, ...(categorie ? { categorie } : {}) } });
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

/** Décisions de fin d'année d'un groupe : passe en classe supérieure, redouble, ou pas encore décidé. */
export async function enregistrerDecisions(form: FormData) {
  const groupeId = txt(form, "groupeId");
  await exigerGroupe(groupeId);
  const base = baseDe(form);
  const inscrits = await db.inscriptionCatechese.findMany({ where: { groupeId, suiteCreee: false, statut: { not: "ABANDON" } } });
  const choix = (id: string): DecisionFinAnnee | null => {
    const v = txt(form, `decision_${id}`);
    return v === "PASSE" || v === "REDOUBLE" ? v : null;
  };
  await db.$transaction(inscrits.map((i) => db.inscriptionCatechese.update({ where: { id: i.id }, data: { decision: choix(i.id) } })));
  const passent = inscrits.filter((i) => choix(i.id) === "PASSE").length;
  const redoublent = inscrits.filter((i) => choix(i.id) === "REDOUBLE").length;
  fin(`${base}/${groupeId}`, `Décisions enregistrées : ${passent} passe(nt), ${redoublent} redouble(nt), ${inscrits.length - passent - redoublent} sans décision.`);
}

/**
 * Réinscrit pour l'année suivante tous les enfants dont la décision est prise :
 * ceux qui passent vont dans l'année supérieure, ceux qui redoublent restent au même niveau.
 * Les groupes de l'année suivante sont créés s'ils n'existent pas encore.
 */
export async function preparerAnneeSuivante(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const annee = txt(form, "annee");
  if (!/^\d{4}-\d{4}$/.test(annee)) fin("/admin/catechese", "Année invalide.", true);
  const suivante = anneeSuivante(annee);
  const inscrits = await db.inscriptionCatechese.findMany({
    where: { groupe: { anneePastorale: annee }, decision: { not: null }, suiteCreee: false, statut: { not: "ABANDON" } },
    include: { groupe: true },
  });
  if (!inscrits.length) fin(`/admin/catechese?annee=${annee}`, "Aucun enfant à réinscrire : indiquez d'abord dans chaque groupe qui passe et qui redouble.", true);
  const groupes = new Map<string, string>(); // niveau → id du groupe de l'année suivante
  const groupePour = async (niveau: string) => {
    if (groupes.has(niveau)) return groupes.get(niveau)!;
    const g =
      (await db.groupeCatechese.findFirst({ where: { anneePastorale: suivante, niveau, actif: true }, orderBy: { nom: "asc" } })) ??
      (await db.groupeCatechese.create({ data: { nom: niveau, niveau, anneePastorale: suivante } }));
    groupes.set(niveau, g.id);
    return g.id;
  };
  let passent = 0, redoublent = 0, terminent = 0;
  for (const i of inscrits) {
    const niveau = i.decision === "REDOUBLE" ? i.groupe.niveau : niveauSuivant(i.groupe.niveau);
    if (niveau) {
      await db.inscriptionCatechese.create({
        data: {
          groupeId: await groupePour(niveau),
          nom: i.nom,
          prenoms: i.prenoms,
          dateNaissance: i.dateNaissance,
          parent: i.parent,
          telephone: i.telephone,
          baptise: i.baptise,
          baptemeLieu: i.baptemeLieu,
          categorie: i.categorie,
          utilisateurId: i.utilisateurId,
          notes: i.decision === "REDOUBLE" ? `Redouble la ${i.groupe.niveau} (${annee}).` : null,
        },
      });
      if (i.decision === "REDOUBLE") redoublent++;
      else passent++;
    } else terminent++;
    await db.inscriptionCatechese.update({ where: { id: i.id }, data: { suiteCreee: true } });
  }
  fin(
    `/admin/catechese?annee=${suivante}`,
    `Année ${suivante} préparée : ${passent} enfant(s) passent en classe supérieure, ${redoublent} redoublent${terminent ? `, ${terminent} terminent le parcours` : ""}.`,
  );
}

/** Le secrétariat encaisse le denier du culte d'un catéchumène (espèces ou Mobile Money reçu au bureau). */
export async function encaisserDenierCatechumene(form: FormData) {
  const moi = await exigerRole(ROLES_GESTION);
  const i = await db.inscriptionCatechese.findUnique({ where: { id: txt(form, "inscriptionId") }, include: { groupe: true } });
  if (!i) redirect("/admin/catechese");
  const base = baseDe(form);
  const retour = txt(form, "retour") || `${base}/${i.groupeId}`;
  const m = Math.round(Number(txt(form, "montant").replace(/\s/g, "")) || 0);
  if (m <= 0) fin(retour, "Indiquez le montant reçu.", true);
  const c = await db.contribution.create({
    data: {
      numeroRecu: await nouveauNumeroRecu(),
      type: "DENIER_DU_CULTE",
      montant: m,
      annee: new Date().getUTCFullYear(),
      periode: `Catéchèse ${i.groupe.anneePastorale}`,
      nomDonateur: `${i.prenoms} ${i.nom}`,
      statut: "PAYEE",
      modePaiement: "ESPECES",
      payeeLe: new Date(),
      utilisateurId: i.utilisateurId,
      inscriptionId: i.id,
      saisieParId: moi.id,
    },
  });
  revalidatePath("/admin/contributions");
  fin(retour, `Denier de ${i.prenoms} ${i.nom} encaissé : ${m.toLocaleString("fr-FR")} F CFA (reçu ${c.numeroRecu}).`);
}
