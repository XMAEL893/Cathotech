import "server-only";
import { db } from "./db";
import { aUnRole, ROLES_EQUIPE, type Utilisateur } from "./auth";

/** L'équipe paroissiale, ou un catéchiste rattaché à ce groupe. */
export async function peutGererGroupe(u: Utilisateur | null, groupeId: string) {
  if (!u) return false;
  if (aUnRole(u, ROLES_EQUIPE)) return true;
  return (await db.groupeCatechese.count({ where: { id: groupeId, comptesCatechistes: { some: { id: u.id } } } })) > 0;
}

/** L'équipe paroissiale, ou un responsable de cette CEB. */
export async function peutGererCeb(u: Utilisateur | null, cebId: string) {
  if (!u) return false;
  if (aUnRole(u, ROLES_EQUIPE)) return true;
  return (await db.ceb.count({ where: { id: cebId, responsables: { some: { id: u.id } } } })) > 0;
}

/** Ce dont une personne est responsable : mouvements, CEB, groupes de catéchèse. */
export async function mesResponsabilites(u: Utilisateur | null) {
  if (!u) return { mouvements: [], cebs: [], groupes: [] };
  const r = await db.utilisateur.findUnique({
    where: { id: u.id },
    select: {
      mouvementsGeres: { where: { actif: true }, select: { id: true, nom: true }, orderBy: { nom: "asc" } },
      cebsGerees: { where: { actif: true }, select: { id: true, nom: true }, orderBy: { nom: "asc" } },
      groupesCatechese: { where: { actif: true }, select: { id: true, nom: true, anneePastorale: true }, orderBy: { nom: "asc" } },
    },
  });
  return { mouvements: r?.mouvementsGeres ?? [], cebs: r?.cebsGerees ?? [], groupes: r?.groupesCatechese ?? [] };
}

