import "server-only";
import { db } from "./db";
import { aUnRole, ROLES_GESTION, type Utilisateur } from "./auth";

/** Le secrétariat, ou un responsable de ce mouvement. */
export async function peutGererMouvement(u: Utilisateur | null, mouvementId: string) {
  if (!u) return false;
  if (aUnRole(u, ROLES_GESTION)) return true;
  return (await db.mouvement.count({ where: { id: mouvementId, responsables: { some: { id: u.id } } } })) > 0;
}
