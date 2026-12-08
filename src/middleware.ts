import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { db } from "@/lib/db";
import { cheminDansEspaces, ESPACES } from "@/lib/espaces";

const EQUIPE = ["ADMIN", "SECRETARIAT", "PRETRE"];

/**
 * Espace secrétariat : un compte à accès limité (ex. le bureau de la catéchèse) ne peut ouvrir que ses pages.
 * Vérifié ici à chaque requête, y compris quand on passe d'une page à l'autre sans recharger.
 * Transmet aussi le chemin demandé aux pages.
 */
export async function middleware(req: NextRequest) {
  const chemin = req.nextUrl.pathname;
  const token = req.cookies.get("cathotech_session")?.value;
  const s = process.env.SESSION_SECRET;
  if (token && s && s.length >= 32) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(s));
      const u = payload.sub ? await db.utilisateur.findUnique({ where: { id: payload.sub }, select: { roles: true, espaces: true } }) : null;
      if (u && u.espaces.length && !u.roles.some((r) => EQUIPE.includes(r)) && !cheminDansEspaces(u.espaces, chemin)) {
        const premier = ESPACES.find((e) => u.espaces.includes(e));
        return NextResponse.redirect(new URL(premier ?? "/", req.url));
      }
    } catch {
      // session invalide : les pages s'en chargent (retour à la connexion)
    }
  }
  const headers = new Headers(req.headers);
  headers.set("x-chemin", chemin);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/admin/:path*"], runtime: "nodejs" };
