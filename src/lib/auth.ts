import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import type { Role } from "@prisma/client";
import { db } from "./db";

const COOKIE = "cathotech_session";
const DUREE_SECONDES = 60 * 60 * 24 * 30; // 30 jours

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET manquant ou trop court (32 caractères minimum)");
  return new TextEncoder().encode(s);
}

export function normaliserTelephone(t: string) {
  return t.replace(/[^\d+]/g, "");
}

export async function hacherMotDePasse(mdp: string) {
  return bcrypt.hash(mdp, 10);
}

export async function verifierMotDePasse(mdp: string, hash: string) {
  return bcrypt.compare(mdp, hash);
}

export async function ouvrirSession(utilisateurId: string) {
  const token = await new SignJWT({ sub: utilisateurId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DUREE_SECONDES}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: DUREE_SECONDES,
    path: "/",
  });
}

export async function fermerSession() {
  (await cookies()).delete(COOKIE);
}

export async function utilisateurCourant() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    return db.utilisateur.findUnique({
      where: { id: payload.sub },
      select: { id: true, nom: true, prenoms: true, telephone: true, roles: true, cebId: true },
    });
  } catch {
    return null;
  }
}

export type Utilisateur = NonNullable<Awaited<ReturnType<typeof utilisateurCourant>>>;

export const ROLES_EQUIPE: Role[] = ["ADMIN", "SECRETARIAT", "PRETRE"];
export const ROLES_GESTION: Role[] = ["ADMIN", "SECRETARIAT"];

export function aUnRole(u: Utilisateur | null, roles: Role[]) {
  return !!u && u.roles.some((r) => roles.includes(r));
}

export async function exigerConnexion(retour = "/") {
  const u = await utilisateurCourant();
  if (!u) redirect(`/connexion?retour=${encodeURIComponent(retour)}`);
  return u;
}

export async function exigerRole(roles: Role[]) {
  const u = await exigerConnexion("/admin");
  if (!aUnRole(u, roles)) redirect("/");
  return u;
}
