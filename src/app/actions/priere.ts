"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { aUnRole, exigerConnexion, exigerRole, ROLES_EQUIPE, ROLES_GESTION } from "@/lib/auth";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/* ---- Intentions de prière ---- */

export async function deposerIntention(form: FormData) {
  const u = await exigerConnexion("/priere");
  const texte = txt(form, "texte");
  if (texte.length < 3 || texte.length > 600) redirect(`/priere?erreur=${encodeURIComponent("Écrivez votre intention (600 caractères maximum).")}`);
  await db.intentionPriere.create({
    data: { texte, prenom: txt(form, "prenom") || u.prenoms.split(" ")[0], publique: form.get("publique") === "on", utilisateurId: u.id },
  });
  redirect(`/priere?ok=${encodeURIComponent("Votre intention a été confiée aux prêtres. Nous prions pour vous.")}`);
}

export async function traiterIntention(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const id = txt(form, "id");
  const action = txt(form, "action");
  if (action === "priee") await db.intentionPriere.update({ where: { id }, data: { prieeLe: new Date() } });
  if (action === "valider") await db.intentionPriere.update({ where: { id }, data: { validee: true } });
  if (action === "masquer") await db.intentionPriere.update({ where: { id }, data: { validee: false, publique: false } });
  if (action === "toutes-priees") await db.intentionPriere.updateMany({ where: { prieeLe: null }, data: { prieeLe: new Date() } });
  revalidatePath("/priere");
  redirect("/admin/priere");
}

/** Après la messe : demandes arrivées à leur dernière messe → célébrées, intentions de prière lues → portées. */
export async function marquerIntentionsLues(form: FormData) {
  const u = await exigerRole(ROLES_EQUIPE);
  const ids = (k: string) => form.getAll(k).map(String).filter(Boolean);
  const demandes = ids("demande");
  const prieres = ids("priere");
  let n = 0;
  if (demandes.length && aUnRole(u, ROLES_GESTION)) {
    n += (await db.demandeMesse.updateMany({ where: { id: { in: demandes }, statut: { in: ["PAYEE", "VALIDEE"] } }, data: { statut: "CELEBREE" } })).count;
  }
  if (prieres.length) n += (await db.intentionPriere.updateMany({ where: { id: { in: prieres }, prieeLe: null }, data: { prieeLe: new Date() } })).count;
  revalidatePath("/priere");
  const retour = txt(form, "retour");
  const chemin = retour.startsWith("/admin/demandes/ambon") ? retour : "/admin/demandes/ambon";
  redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}ok=${encodeURIComponent(n ? `${n} intention(s) marquée(s) comme lue(s).` : "Rien à mettre à jour.")}`);
}

/* ---- Rendez-vous ---- */

export async function creerCreneaux(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const jour = txt(form, "date");
  const [h1, m1] = txt(form, "de").split(":").map(Number);
  const [h2, m2] = txt(form, "a").split(":").map(Number);
  const duree = Math.max(10, Number(txt(form, "duree")) || 30);
  const pretre = txt(form, "pretre");
  if (!jour || isNaN(h1) || isNaN(h2) || !pretre) redirect(`/admin/rendez-vous?erreur=${encodeURIComponent("Indiquez la date, les heures et le prêtre.")}`);
  const semaines = Math.min(12, Math.max(1, Number(txt(form, "semaines")) || 1));
  const data = [];
  for (let s = 0; s < semaines; s++) {
    const base = new Date(`${jour}T00:00:00Z`).getTime() + s * 7 * 86400000;
    for (let t = h1 * 60 + m1; t + duree <= h2 * 60 + m2; t += duree) {
      data.push({ debut: new Date(base + t * 60000), dureeMin: duree, pretre, lieu: txt(form, "lieu") || null });
    }
  }
  if (!data.length) redirect(`/admin/rendez-vous?erreur=${encodeURIComponent("L'heure de fin doit être après l'heure de début.")}`);
  await db.creneauRendezVous.createMany({ data });
  revalidatePath("/rendez-vous");
  redirect(`/admin/rendez-vous?ok=${encodeURIComponent(`${data.length} créneau(x) ouverts.`)}`);
}

export async function annulerCreneau(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const c = await db.creneauRendezVous.findUnique({ where: { id: txt(form, "id") } });
  if (c?.reserveParId) await db.creneauRendezVous.update({ where: { id: c.id }, data: { annule: true } });
  else if (c) await db.creneauRendezVous.delete({ where: { id: c.id } });
  revalidatePath("/rendez-vous");
  redirect("/admin/rendez-vous");
}

export async function reserverCreneau(form: FormData) {
  const u = await exigerConnexion("/rendez-vous");
  const motif = txt(form, "motif");
  // Réservation atomique : seulement si le créneau est encore libre
  const r = await db.creneauRendezVous.updateMany({
    where: { id: txt(form, "id"), reserveParId: null, annule: false, debut: { gt: new Date() } },
    data: { reserveParId: u.id, motif: motif || null },
  });
  if (r.count === 0) redirect(`/rendez-vous?erreur=${encodeURIComponent("Ce créneau vient d'être pris. Choisissez-en un autre.")}`);
  redirect(`/rendez-vous?ok=${encodeURIComponent("Rendez-vous confirmé.")}`);
}

export async function annulerMonRendezVous(form: FormData) {
  const u = await exigerConnexion("/rendez-vous");
  await db.creneauRendezVous.updateMany({ where: { id: txt(form, "id"), reserveParId: u.id }, data: { reserveParId: null, motif: null } });
  redirect(`/rendez-vous?ok=${encodeURIComponent("Rendez-vous annulé.")}`);
}
