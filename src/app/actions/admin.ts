"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ModePaiement, Role, StatutDemande, TypeTour } from "@prisma/client";
import { notifierUtilisateur } from "@/lib/notifications";
import { db } from "@/lib/db";
import { exigerRole, exigerRoleReel, hacherMotDePasse, normaliserTelephone, ROLES_GESTION } from "@/lib/auth";
import { nouvelleReference } from "@/lib/paiement";
import { dateLongue } from "@/lib/format";
import { devinerNature, estNature, normaliserHeure } from "@/lib/intentions";
import { ESPACES } from "@/lib/espaces";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const entier = (f: FormData, k: string) => Math.max(0, Math.round(Number(txt(f, k).replace(/\s/g, "")) || 0));

function retour(chemin: string, message?: string, erreur = false): never {
  revalidatePath("/", "layout");
  redirect(message ? `${chemin}${chemin.includes("?") ? "&" : "?"}${erreur ? "erreur" : "ok"}=${encodeURIComponent(message)}` : chemin);
}

/* ---------- Demandes de messe ---------- */

const TRANSITIONS: Record<string, { de: StatutDemande[]; vers: StatutDemande; champ?: "valideeLe" }> = {
  valider: { de: ["PAYEE"], vers: "VALIDEE", champ: "valideeLe" },
  celebrer: { de: ["VALIDEE", "PAYEE"], vers: "CELEBREE" },
  annuler: { de: ["EN_ATTENTE_PAIEMENT", "PAYEE", "VALIDEE"], vers: "ANNULEE" },
};

export async function changerStatutDemande(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const id = txt(form, "id");
  const t = TRANSITIONS[txt(form, "action")];
  const chemin = txt(form, "retour") || "/admin/demandes";
  if (!t) retour(chemin);
  const n = await db.demandeMesse.updateMany({
    where: { id, statut: { in: t.de } },
    data: { statut: t.vers, ...(t.champ ? { [t.champ]: new Date() } : {}) },
  });
  if (n.count && t.vers === "VALIDEE") {
    const d = await db.demandeMesse.findUnique({ where: { id } });
    await notifierUtilisateur(d?.utilisateurId, {
      titre: "Votre messe est programmée",
      corps: `Intention « ${d?.intention.slice(0, 80)} » : messe prévue le ${d ? dateLongue(d.dateSouhaitee) : ""}${d?.heure ? ` à ${d.heure}` : ""}.`,
      url: "/mes-demandes",
    });
  }
  retour(chemin);
}

export async function saisirDemandeEspeces(form: FormData) {
  const u = await exigerRole(ROLES_GESTION);
  const type = await db.typeOffrande.findUnique({ where: { id: txt(form, "typeId") } });
  const date = new Date(`${txt(form, "date")}T00:00:00Z`);
  const intention = txt(form, "intention");
  const demandeur = txt(form, "demandeur");
  const nature = txt(form, "nature");
  if (!type || isNaN(date.getTime()) || !intention || !demandeur) {
    retour("/admin/demandes?vue=a-valider", "Remplissez tous les champs de la demande.", true);
  }
  await db.demandeMesse.create({
    data: {
      reference: await nouvelleReference(),
      intention,
      demandeur,
      nature: estNature(nature) ? nature : devinerNature(intention),
      dateSouhaitee: date,
      heure: normaliserHeure(txt(form, "heure")),
      typeId: type.id,
      montant: type.montant,
      statut: "VALIDEE",
      modePaiement: "ESPECES" as ModePaiement,
      payeeLe: new Date(),
      valideeLe: new Date(),
      saisieParId: u.id,
    },
  });
  retour("/admin/demandes?vue=validees", "Demande enregistrée et validée.");
}

/* ---------- Plannings ---------- */

export async function genererPlanning(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const mois = txt(form, "mois"); // AAAA-MM
  const m = /^(\d{4})-(\d{2})$/.exec(mois);
  if (!m) retour("/admin/plannings");
  const annee = Number(m[1]);
  const idxMois = Number(m[2]) - 1;
  const debut = new Date(Date.UTC(annee, idxMois, 1));
  const fin = new Date(Date.UTC(annee, idxMois + 1, 1));

  const [p, cebs] = await Promise.all([
    db.parametres.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } }),
    db.ceb.findMany({ where: { actif: true }, orderBy: { nom: "asc" } }),
  ]);
  if (cebs.length === 0) retour(`/admin/plannings?mois=${mois}`, "Ajoutez d'abord des CEB dans les Paramètres.", true);

  let crees = 0;
  for (const [type, jours] of [["NETTOYAGE", p.joursNettoyage], ["REPAS_PRETRES", p.joursRepas]] as [TypeTour, number[]][]) {
    // On reprend la rotation là où elle s'était arrêtée
    const dernier = await db.tourPlanning.findFirst({ where: { type, date: { lt: debut } }, orderBy: { date: "desc" } });
    let i = dernier ? (cebs.findIndex((c) => c.id === dernier.cebId) + 1) % cebs.length : 0;
    const existants = new Set(
      (await db.tourPlanning.findMany({ where: { type, date: { gte: debut, lt: fin } } })).map((t) => t.date.getTime()),
    );
    for (let d = new Date(debut); d < fin; d = new Date(d.getTime() + 86400000)) {
      if (!jours.includes(d.getUTCDay()) || existants.has(d.getTime())) continue;
      await db.tourPlanning.create({ data: { type, date: d, cebId: cebs[i].id } });
      i = (i + 1) % cebs.length;
      crees++;
    }
  }
  retour(`/admin/plannings?mois=${mois}`, crees ? `${crees} tours ajoutés au planning.` : "Le planning de ce mois est déjà complet.");
}

export async function modifierTour(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const id = txt(form, "id");
  const mois = txt(form, "mois");
  if (txt(form, "action") === "supprimer") {
    await db.tourPlanning.delete({ where: { id } }).catch(() => null);
  } else {
    await db.tourPlanning.update({ where: { id }, data: { cebId: txt(form, "cebId"), note: txt(form, "note") || null } });
  }
  retour(`/admin/plannings?mois=${mois}`, "Planning mis à jour.");
}

export async function ajouterTour(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const mois = txt(form, "mois");
  const date = new Date(`${txt(form, "date")}T00:00:00Z`);
  const type = txt(form, "type") as TypeTour;
  if (isNaN(date.getTime()) || !["NETTOYAGE", "REPAS_PRETRES"].includes(type)) retour(`/admin/plannings?mois=${mois}`);
  await db.tourPlanning.upsert({
    where: { type_date: { type, date } },
    update: { cebId: txt(form, "cebId"), note: txt(form, "note") || null },
    create: { type, date, cebId: txt(form, "cebId"), note: txt(form, "note") || null },
  });
  retour(`/admin/plannings?mois=${mois}`, "Tour ajouté.");
}

/* ---------- Mouvements ---------- */

export async function ajouterActivite(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const date = new Date(txt(form, "date"));
  if (!txt(form, "titre") || isNaN(date.getTime())) retour("/admin/mouvements", "Indiquez un titre et une date.", true);
  await db.activiteMouvement.create({
    data: { mouvementId: txt(form, "mouvementId"), titre: txt(form, "titre"), date, lieu: txt(form, "lieu") || null },
  });
  retour("/admin/mouvements", "Activité ajoutée.");
}

export async function supprimerActivite(form: FormData) {
  await exigerRole(ROLES_GESTION);
  await db.activiteMouvement.delete({ where: { id: txt(form, "id") } }).catch(() => null);
  retour("/admin/mouvements");
}

/* ---------- Familles et paroissiens ---------- */

export async function ajouterFamille(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const nom = txt(form, "nom");
  if (!nom) retour("/admin/paroissiens", "Indiquez le nom de la famille.", true);
  const f = await db.famille.create({
    data: { nom, quartier: txt(form, "quartier") || null, telephone: txt(form, "telephone") || null, cebId: txt(form, "cebId") || null },
  });
  retour(`/admin/paroissiens?famille=${f.id}`, "Famille ajoutée.");
}

export async function ajouterMembre(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const familleId = txt(form, "familleId");
  if (!txt(form, "nom") || !txt(form, "prenoms")) retour(`/admin/paroissiens?famille=${familleId}`, "Indiquez le nom et les prénoms.", true);
  const naissance = txt(form, "dateNaissance");
  await db.paroissien.create({
    data: {
      familleId,
      nom: txt(form, "nom"),
      prenoms: txt(form, "prenoms"),
      telephone: txt(form, "telephone") || null,
      sexe: txt(form, "sexe") || null,
      dateNaissance: naissance ? new Date(`${naissance}T00:00:00Z`) : null,
      baptise: form.get("baptise") === "on",
      communie: form.get("communie") === "on",
      confirme: form.get("confirme") === "on",
      marieEglise: form.get("marieEglise") === "on",
    },
  });
  retour(`/admin/paroissiens?famille=${familleId}`, "Membre ajouté.");
}

export async function modifierSacrementsMembre(form: FormData) {
  await exigerRole(ROLES_GESTION);
  await db.paroissien.update({
    where: { id: txt(form, "id") },
    data: {
      baptise: form.get("baptise") === "on",
      communie: form.get("communie") === "on",
      confirme: form.get("confirme") === "on",
      marieEglise: form.get("marieEglise") === "on",
    },
  });
  retour(`/admin/paroissiens?famille=${txt(form, "familleId")}`, "Sacrements mis à jour.");
}

export async function supprimerMembre(form: FormData) {
  await exigerRole(ROLES_GESTION);
  await db.paroissien.delete({ where: { id: txt(form, "id") } }).catch(() => null);
  retour(`/admin/paroissiens?famille=${txt(form, "familleId")}`);
}

/* ---------- Paramètres (administrateur) ---------- */

const P = "/admin/parametres";

export async function enregistrerParoisse(form: FormData) {
  await exigerRoleReel(["ADMIN"]);
  const jours = (k: string) => form.getAll(k).map(Number).filter((n) => n >= 0 && n <= 6);
  await db.parametres.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: {
      nomParoisse: txt(form, "nomParoisse") || "[Nom de la paroisse]",
      horaires: txt(form, "horaires"),
      repasDetail: txt(form, "repasDetail") || "Midi et soir",
      joursRepas: jours("joursRepas"),
      joursNettoyage: jours("joursNettoyage"),
      montantDenier: entier(form, "montantDenier"),
      nomDiocese: txt(form, "nomDiocese") || "[Nom du diocèse]",
      denierEnfant: entier(form, "denierEnfant"),
      denierJeune: entier(form, "denierJeune"),
      denierAdulte: entier(form, "denierAdulte"),
    },
  });
  retour(P, "Réglages enregistrés.");
}

export async function enregistrerCeb(form: FormData) {
  await exigerRole(["ADMIN", "SECRETARIAT"]);
  const id = txt(form, "id");
  const nom = txt(form, "nom");
  if (!nom) retour(P, "Indiquez le nom de la CEB.", true);
  try {
    if (id) await db.ceb.update({ where: { id }, data: { nom, quartier: txt(form, "quartier") || null, actif: form.get("actif") === "on" } });
    else await db.ceb.create({ data: { nom, quartier: txt(form, "quartier") || null } });
  } catch {
    retour(P, "Une CEB porte déjà ce nom.", true);
  }
  retour(P, id ? "CEB modifiée." : "CEB ajoutée.");
}

export async function enregistrerTypeOffrande(form: FormData) {
  await exigerRole(["ADMIN"]);
  const id = txt(form, "id");
  const data = { nom: txt(form, "nom"), montant: entier(form, "montant"), nbMesses: Math.max(1, entier(form, "nbMesses")), actif: id ? form.get("actif") === "on" : true };
  if (!data.nom || data.montant <= 0) retour(P, "Indiquez un nom et un montant.", true);
  try {
    if (id) await db.typeOffrande.update({ where: { id }, data });
    else await db.typeOffrande.create({ data: { ...data, ordre: (await db.typeOffrande.count()) + 1 } });
  } catch {
    retour(P, "Un type de messe porte déjà ce nom.", true);
  }
  retour(P, "Offrandes enregistrées.");
}

export async function enregistrerMouvement(form: FormData) {
  await exigerRole(["ADMIN", "SECRETARIAT"]);
  const id = txt(form, "id");
  const nom = txt(form, "nom");
  if (!nom) retour(P, "Indiquez le nom du mouvement.", true);
  try {
    if (id) await db.mouvement.update({ where: { id }, data: { nom, actif: form.get("actif") === "on" } });
    else await db.mouvement.create({ data: { nom } });
  } catch {
    retour(P, "Un mouvement porte déjà ce nom.", true);
  }
  retour(P, "Mouvement enregistré.");
}

const ROLES: Role[] = ["ADMIN", "SECRETARIAT", "PRETRE", "RESPONSABLE_CEB", "RESPONSABLE_MOUVEMENT", "CATECHISTE", "PAROISSIEN", "LOCATAIRE"];

/**
 * Création d'un compte ou changement de ses rôles, par l'administrateur ou le secrétariat.
 * Le secrétariat ne peut ni donner le rôle d'administrateur ni modifier le compte d'un administrateur.
 */
export async function enregistrerCompte(form: FormData) {
  const moi = await exigerRoleReel(ROLES_GESTION);
  const estAdmin = moi.rolesReels.includes("ADMIN");
  const espaces = form.getAll("espaces").map(String).filter((e) => ESPACES.includes(e));
  const telephone = normaliserTelephone(txt(form, "telephone"));
  let roles = form.getAll("roles").map(String).filter((r): r is Role => ROLES.includes(r as Role));
  if (!estAdmin) roles = roles.filter((r) => r !== "ADMIN");
  if (!roles.length) roles = ["PAROISSIEN"];
  const existant = await db.utilisateur.findUnique({ where: { telephone } });
  if (existant?.roles.includes("ADMIN") && !estAdmin) retour(P, "Seul l'administrateur peut modifier le compte d'un administrateur.", true);
  if (existant?.id === moi.id && estAdmin && !roles.includes("ADMIN")) retour(P, "Vous ne pouvez pas retirer votre propre rôle d'administrateur.", true);
  const ids = (k: string) => form.getAll(k).map(String).filter(Boolean);
  const liens = {
    cebsGerees: ids("cebsGerees"),
    mouvementsGeres: ids("mouvementsGeres"),
    groupesCatechese: ids("groupesCatechese"),
  };
  const mdp = txt(form, "motDePasse");
  if (mdp && mdp.length < 6) retour(P, "Le mot de passe doit faire au moins 6 caractères.", true);
  if (existant) {
    await db.utilisateur.update({
      where: { id: existant.id },
      data: {
        roles,
        espaces,
        cebsGerees: { set: liens.cebsGerees.map((id) => ({ id })) },
        mouvementsGeres: { set: liens.mouvementsGeres.map((id) => ({ id })) },
        groupesCatechese: { set: liens.groupesCatechese.map((id) => ({ id })) },
        ...(mdp ? { motDePasse: await hacherMotDePasse(mdp) } : {}),
      },
    });
    retour(P, `Compte de ${existant.prenoms} ${existant.nom} mis à jour${mdp ? ", avec le nouveau mot de passe" : ""}.`);
  }
  if (!txt(form, "nom") || !txt(form, "prenoms") || !mdp || telephone.length < 8) {
    retour(P, "Pour un nouveau compte : nom, prénoms, téléphone et mot de passe (6 caractères minimum).", true);
  }
  await db.utilisateur.create({
    data: {
      telephone,
      nom: txt(form, "nom"),
      prenoms: txt(form, "prenoms"),
      motDePasse: await hacherMotDePasse(mdp),
      roles,
      espaces,
      cebsGerees: { connect: liens.cebsGerees.map((id) => ({ id })) },
      mouvementsGeres: { connect: liens.mouvementsGeres.map((id) => ({ id })) },
      groupesCatechese: { connect: liens.groupesCatechese.map((id) => ({ id })) },
    },
  });
  retour(P, "Compte créé.");
}

export async function changerMotDePasse(form: FormData) {
  const moi = await exigerRole(["ADMIN", "SECRETARIAT", "PRETRE"]);
  const mdp = txt(form, "motDePasse");
  if (mdp.length < 8) retour("/admin/compte", "Le mot de passe doit faire au moins 8 caractères.", true);
  await db.utilisateur.update({ where: { id: moi.id }, data: { motDePasse: await hacherMotDePasse(mdp) } });
  retour("/admin/compte", "Mot de passe changé.");
}
