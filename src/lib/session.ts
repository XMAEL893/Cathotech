import { SignJWT } from "jose";

export const COOKIE = "cathotech_session";

/**
 * Une fois connecté, on reste connecté : la session dure un an et se prolonge
 * automatiquement à chaque visite (voir middleware). Seul « Se déconnecter » y met fin.
 * (Les navigateurs refusent les cookies de plus de 400 jours.)
 */
export const DUREE_SECONDES = 60 * 60 * 24 * 365;

/** Au-delà de cet âge, la session est renouvelée pour une nouvelle année lors de la visite suivante. */
export const RENOUVELER_APRES_SECONDES = 60 * 60 * 24;

export const OPTIONS_COOKIE = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: DUREE_SECONDES,
  path: "/",
};

export function signerSession(utilisateurId: string, cle: Uint8Array) {
  return new SignJWT({ sub: utilisateurId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DUREE_SECONDES}s`)
    .sign(cle);
}
