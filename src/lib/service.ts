import { db } from "@/lib/db";
import { notifierUtilisateur } from "@/lib/notifications";

const FUSEAU = "Africa/Abidjan";

export function libelleMesse(m: { debut: Date; libelle?: string | null }) {
  const jour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: FUSEAU }).format(m.debut);
  const h = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: FUSEAU }).format(m.debut).replace(":", "h");
  return `${m.libelle ? `${m.libelle}, ` : "messe du "}${jour} à ${h}`;
}

/** Lundi (00h00 UTC) de la semaine qui contient la date. */
export function lundiDe(d: Date) {
  const j = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  j.setUTCDate(j.getUTCDate() - ((j.getUTCDay() + 6) % 7));
  return j;
}

/** Comptes à prévenir pour une affectation : la personne, ou les responsables et membres du mouvement. */
export async function comptesAffectation(a: { utilisateurId: string | null; mouvementId: string | null }) {
  if (a.utilisateurId) return [a.utilisateurId];
  if (!a.mouvementId) return [];
  const m = await db.mouvement.findUnique({
    where: { id: a.mouvementId },
    include: { responsables: { select: { id: true } }, membres: { where: { actif: true, enAttente: false, utilisateurId: { not: null } }, select: { utilisateurId: true } } },
  });
  if (!m) return [];
  return [...new Set([...m.responsables.map((r) => r.id), ...m.membres.map((x) => x.utilisateurId!)])];
}

export async function prevenirAffectation(a: { role: string; utilisateurId: string | null; mouvementId: string | null }, messe: { debut: Date; libelle: string | null }, rappel = false) {
  const ids = await comptesAffectation(a);
  for (const id of ids) {
    await notifierUtilisateur(id, {
      titre: rappel ? "Rappel : service de demain" : "Service de messe",
      corps: `${a.role} : ${libelleMesse(messe)}.`,
      url: "/service",
    });
  }
  return ids.length;
}

/** Appelé chaque matin : rappelle leur service à ceux qui servent le lendemain. */
export async function envoyerRappelsService() {
  const demain = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate() + 1));
  const apres = new Date(demain.getTime() + 864e5);
  const affectations = await db.affectationService.findMany({ where: { rappelEnvoye: false, messe: { debut: { gte: demain, lt: apres } } }, include: { messe: true } });
  let n = 0;
  for (const a of affectations) {
    n += await prevenirAffectation(a, a.messe, true);
    await db.affectationService.update({ where: { id: a.id }, data: { rappelEnvoye: true } });
  }
  return n;
}
