import "server-only";
import { redirect } from "next/navigation";
import { aUnRole, exigerConnexion, ROLES_EQUIPE } from "./auth";
import { ESPACES } from "./espaces";

/**
 * Entrée de l'espace secrétariat : l'équipe passe ; un compte à accès limité ne passe que sur ses pages,
 * sinon il est renvoyé vers sa première page.
 */
export async function gardeSecretariat() {
  const u = await exigerConnexion("/admin");
  if (aUnRole(u, ROLES_EQUIPE)) return u;
  const premier = ESPACES.find((e) => u.espaces.includes(e));
  redirect(premier ?? "/");
}

/** Un locataire qui n'est pas paroissien : il n'a que son écran (loyer, réservations). */
export function estExterne(u: { roles: string[] } | null) {
  return !!u && u.roles.length > 0 && u.roles.every((r) => r === "LOCATAIRE");
}

/** L'écran sur lequel chacun arrive après s'être connecté. */
export async function ecranAccueil(utilisateurId: string) {
  const { db } = await import("./db");
  const u = await db.utilisateur.findUnique({
    where: { id: utilisateurId },
    select: {
      roles: true, espaces: true, telephone: true,
      cebsGerees: { where: { actif: true }, select: { id: true } },
      mouvementsGeres: { where: { actif: true }, select: { id: true } },
      groupesCatechese: { where: { actif: true }, select: { id: true } },
    },
  });
  if (!u) return "/";
  if (u.roles.some((r) => ROLES_EQUIPE.includes(r))) return "/admin";
  const premier = ESPACES.find((e) => u.espaces.includes(e));
  if (premier) return premier;
  if (estExterne(u)) return "/loyer";
  const ecrans = [
    ...u.groupesCatechese.map((g) => `/catechese/groupe/${g.id}`),
    ...u.cebsGerees.map((c) => `/ceb/${c.id}`),
    ...u.mouvementsGeres.map((m) => `/mouvements/${m.id}`),
  ];
  if (ecrans.length === 1) return ecrans[0];
  return "/";
}
