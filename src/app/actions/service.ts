"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, getParametres } from "@/lib/db";
import { exigerRole, ROLES_EQUIPE } from "@/lib/auth";
import { normaliserTelephone } from "@/lib/auth";
import { prevenirAffectation } from "@/lib/service";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function fin(semaine: string, msg: string, erreur = false): never {
  revalidatePath("/admin/service-messe");
  revalidatePath("/service");
  redirect(`/admin/service-messe?${semaine ? `semaine=${semaine}&` : ""}${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}

/** Crée une ou plusieurs messes : une date, des heures (« 7h00, 9h30 »), répétées chaque semaine si demandé. */
export async function creerMesses(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const semaine = txt(form, "semaine");
  const date = txt(form, "date");
  const heures = [...txt(form, "heures").matchAll(/(\d{1,2})\s*[hH:]\s*(\d{2})?/g)].map((m) => [Number(m[1]), Number(m[2] ?? 0)] as const).filter(([h, mn]) => h < 24 && mn < 60);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || heures.length === 0) fin(semaine, "Indiquez la date et au moins une heure (ex. 7h00, 9h30).", true);
  const repeter = Math.min(12, Math.max(1, Number(txt(form, "repeter")) || 1));
  const libelle = txt(form, "libelle") || null;
  let crees = 0;
  for (let s = 0; s < repeter; s++) {
    for (const [h, mn] of heures) {
      const d = new Date(`${date}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 7 * s);
      d.setUTCHours(h, mn); // Abidjan = UTC
      if (await db.messeService.findFirst({ where: { debut: d } })) continue;
      await db.messeService.create({ data: { debut: d, libelle } });
      crees++;
    }
  }
  fin(semaine || date, crees ? `${crees} messe(s) ajoutée(s) au planning.` : "Ces messes sont déjà dans le planning.");
}

type Cible = { nom: string; utilisateurId: string | null; mouvementId: string | null };

async function resoudre(valeur: string): Promise<Cible> {
  const tel = valeur.match(/·\s*(\+?[\d ]{8,})\s*$/);
  if (tel) {
    const u = await db.utilisateur.findUnique({ where: { telephone: normaliserTelephone(tel[1]) } });
    if (u) return { nom: `${u.prenoms} ${u.nom}`, utilisateurId: u.id, mouvementId: null };
  }
  const m = await db.mouvement.findFirst({ where: { nom: { equals: valeur, mode: "insensitive" } } });
  if (m) return { nom: m.nom, utilisateurId: null, mouvementId: m.id };
  return { nom: valeur, utilisateurId: null, mouvementId: null };
}

export async function enregistrerAffectations(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const semaine = txt(form, "semaine");
  const messe = await db.messeService.findUnique({ where: { id: txt(form, "messeId") }, include: { affectations: true } });
  if (!messe) fin(semaine, "Messe introuvable.", true);
  const p = await getParametres();
  const roles = [...new Set([...p.rolesService, ...messe.affectations.map((a) => a.role)])];
  const libelle = txt(form, "libelle") || null;
  await db.messeService.update({ where: { id: messe.id }, data: { libelle, notes: txt(form, "notes") || null } });
  let prevenus = 0;
  for (const [i, role] of roles.entries()) {
    const valeur = txt(form, `role-${i}`);
    const avant = messe.affectations.find((a) => a.role === role);
    if (!valeur) {
      if (avant) await db.affectationService.delete({ where: { id: avant.id } });
      continue;
    }
    const c = await resoudre(valeur);
    if (avant && avant.nom === c.nom && avant.utilisateurId === c.utilisateurId && avant.mouvementId === c.mouvementId) continue;
    const a = await db.affectationService.upsert({
      where: { messeId_role: { messeId: messe.id, role } },
      create: { messeId: messe.id, role, ...c },
      update: { ...c, rappelEnvoye: false },
    });
    if (messe.debut > new Date()) prevenus += await prevenirAffectation(a, { debut: messe.debut, libelle });
  }
  fin(semaine, `Planning enregistré.${prevenus ? ` ${prevenus} personne(s) prévenue(s) par notification.` : ""}`);
}

export async function supprimerMesse(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  await db.messeService.delete({ where: { id: txt(form, "messeId") } }).catch(() => null);
  fin(txt(form, "semaine"), "Messe retirée du planning.");
}

/** Recopie les affectations d'une semaine sur la suivante (mêmes jours et heures). */
export async function copierSemaine(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const semaine = txt(form, "semaine");
  const debut = new Date(`${semaine}T00:00:00Z`);
  if (isNaN(debut.getTime())) fin("", "Semaine invalide.", true);
  const fin7 = new Date(debut.getTime() + 7 * 864e5);
  const messes = await db.messeService.findMany({ where: { debut: { gte: debut, lt: fin7 } }, include: { affectations: true } });
  let n = 0;
  for (const m of messes) {
    const d = new Date(m.debut.getTime() + 7 * 864e5);
    if (await db.messeService.findFirst({ where: { debut: d } })) continue;
    await db.messeService.create({
      data: { debut: d, libelle: m.libelle, affectations: { create: m.affectations.map((a) => ({ role: a.role, nom: a.nom, utilisateurId: a.utilisateurId, mouvementId: a.mouvementId })) } },
    });
    n++;
  }
  const suivante = fin7.toISOString().slice(0, 10);
  fin(suivante, n ? `${n} messe(s) recopiée(s) sur la semaine suivante. Modifiez ce qui change ; chacun recevra aussi un rappel la veille.` : "La semaine suivante a déjà ses messes.");
}

export async function enregistrerRolesService(form: FormData) {
  await exigerRole(ROLES_EQUIPE);
  const roles = [...new Set(txt(form, "roles").split("\n").map((r) => r.trim()).filter(Boolean))].slice(0, 20);
  if (roles.length === 0) fin(txt(form, "semaine"), "Indiquez au moins un service.", true);
  await db.parametres.update({ where: { id: 1 }, data: { rolesService: roles } });
  fin(txt(form, "semaine"), "Liste des services enregistrée.");
}
