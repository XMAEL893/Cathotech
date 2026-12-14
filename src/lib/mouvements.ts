import "server-only";
import { db } from "./db";
import { aUnRole, ROLES_GESTION, type Utilisateur } from "./auth";

/** Le secrétariat, ou un responsable de ce mouvement. */
export async function peutGererMouvement(u: Utilisateur | null, mouvementId: string) {
  if (!u) return false;
  if (aUnRole(u, ROLES_GESTION)) return true;
  return (await db.mouvement.count({ where: { id: mouvementId, responsables: { some: { id: u.id } } } })) > 0;
}

/**
 * Seuls les responsables du mouvement voient et gèrent les cotisations internes des membres.
 * Le secrétariat (et même l'administrateur) ne les voit pas, sauf s'il est lui-même responsable du mouvement.
 */
export async function estResponsableMouvement(u: Utilisateur | null, mouvementId: string) {
  if (!u) return false;
  return (await db.mouvement.count({ where: { id: mouvementId, responsables: { some: { id: u.id } } } })) > 0;
}
