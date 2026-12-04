"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { StatutFunerailles } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerConnexion, exigerRole, ROLES_EQUIPE } from "@/lib/auth";
import { destinataires, envoyerPush, notifierUtilisateur } from "@/lib/notifications";
import { LIBELLE_STATUT_FUNERAILLES, nouvelleReferenceDossier } from "@/lib/dossiers";
import { de, dateLongue, heure } from "@/lib/format";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const jour = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null);
/** « 2026-12-12T10:00 » saisi à Abidjan (UTC). */
const moment = (v: string) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? new Date(`${v}:00Z`) : null);
function versDossier(id: string, msg: string, erreur = false): never {
  revalidatePath("/admin/funerailles");
  revalidatePath("/funerailles");
  redirect(`/admin/funerailles/${id}?${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}
function retourFamille(msg: string, erreur = false): never {
  redirect(`/funerailles?${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}

export async function demanderFunerailles(form: FormData) {
  const u = await exigerConnexion("/funerailles");
  const d = {
    nomDefunt: txt(form, "nomDefunt").toUpperCase(),
    prenomsDefunt: txt(form, "prenomsDefunt"),
    sexe: txt(form, "sexe") || null,
    age: Number(txt(form, "age")) || null,
    dateDeces: jour(txt(form, "dateDeces")),
    cebId: txt(form, "cebId") || null,
    dateLevee: moment(txt(form, "dateLevee")),
    dateCelebration: moment(txt(form, "dateCelebration")),
    inhumation: txt(form, "inhumation") || null,
    contactNom: txt(form, "contactNom") || `${u.prenoms} ${u.nom}`,
    contactTel: txt(form, "contactTel") || u.telephone,
    message: txt(form, "message") || null,
  };
  if (!d.nomDefunt || !d.prenomsDefunt) retourFamille("Indiquez le nom et les prénoms du défunt.", true);
  await db.dossierFunerailles.create({ data: { ...d, reference: await nouvelleReferenceDossier("FUN"), utilisateurId: u.id } });
  revalidatePath("/admin/funerailles");
  retourFamille("Demande transmise au secrétariat, qui vous appellera rapidement pour fixer la célébration. Nous prions avec vous.");
}

export async function mettreAJourFunerailles(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const id = txt(form, "id");
  const avant = await db.dossierFunerailles.findUnique({ where: { id } });
  if (!avant) redirect("/admin/funerailles");
  const statut = txt(form, "statut") as StatutFunerailles;
  const data = {
    statut: statut in LIBELLE_STATUT_FUNERAILLES ? statut : avant.statut,
    dateLevee: moment(txt(form, "dateLevee")),
    dateCelebration: moment(txt(form, "dateCelebration")),
    lieu: txt(form, "lieu") || null,
    inhumation: txt(form, "inhumation") || null,
    celebrant: txt(form, "celebrant") || null,
    cebId: txt(form, "cebId") || null,
    notes: txt(form, "notes") || null,
  };
  await db.dossierFunerailles.update({ where: { id }, data });
  if (data.statut === "CONFIRMEES" && (avant.statut !== "CONFIRMEES" || data.dateCelebration?.getTime() !== avant.dateCelebration?.getTime())) {
    await notifierUtilisateur(avant.utilisateurId, {
      titre: "Funérailles confirmées",
      corps: `${avant.prenomsDefunt} ${avant.nomDefunt}${data.dateCelebration ? ` : célébration le ${dateLongue(data.dateCelebration)} à ${heure(data.dateCelebration)}` : ""}${data.lieu ? `, ${data.lieu}` : ""}.`,
      url: "/funerailles",
    });
  }
  versDossier(id, "Dossier enregistré.");
}

/** Avis de décès dans les annonces, au programme de l'église, et notification à la CEB du défunt. */
export async function annoncerDeces(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const id = txt(form, "id");
  const d = await db.dossierFunerailles.findUnique({ where: { id } });
  if (!d) redirect("/admin/funerailles");
  const qui = `${d.prenomsDefunt} ${d.nomDefunt}`;
  const quand = d.dateCelebration ? ` Les obsèques seront célébrées le ${dateLongue(d.dateCelebration)} à ${heure(d.dateCelebration)}${d.lieu ? ` (${d.lieu})` : ""}.` : "";
  const levee = d.dateLevee ? ` Levée du corps le ${dateLongue(d.dateLevee)} à ${heure(d.dateLevee)}.` : "";
  const ceb = d.cebId ? await db.ceb.findUnique({ where: { id: d.cebId } }) : null;
  const contenu = `La communauté paroissiale a la douleur d'annoncer le rappel à Dieu ${de(qui)}${d.age ? `, à l'âge de ${d.age} ans` : ""}${ceb ? ` (${ceb.nom})` : ""}.${levee}${quand} Prions pour le repos de son âme et pour sa famille.`;
  const fin = d.dateCelebration ? new Date(d.dateCelebration.getTime() + 864e5) : new Date(Date.now() + 10 * 864e5);
  await db.annonce.create({ data: { titre: `Avis de décès : ${qui}`, contenu, expireLe: fin } });
  if (d.dateCelebration) {
    const titre = `Funérailles ${de(qui)}`;
    if (!(await db.evenement.findFirst({ where: { titre, debut: d.dateCelebration } }))) {
      await db.evenement.create({ data: { titre, debut: d.dateCelebration, lieu: d.lieu, categorie: "CELEBRATION" } });
    }
  }
  let prevenus = 0;
  if (d.cebId) {
    try {
      const pub = await destinataires(`CEB:${d.cebId}`);
      prevenus = await envoyerPush(await db.abonnementPush.findMany({ where: { utilisateurId: { in: pub.utilisateurs ?? [] } } }), { titre: `Avis de décès : ${qui}`, corps: contenu, url: "/" });
    } catch (e) {
      console.error(e);
    }
  }
  revalidatePath("/");
  revalidatePath("/agenda");
  versDossier(id, `Avis de décès publié dans les annonces${d.dateCelebration ? " et au programme de l'église" : ""}.${d.cebId ? ` Notification reçue sur ${prevenus} téléphone(s) de la CEB.` : ""}`);
}
