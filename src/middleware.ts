import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { db } from "@/lib/db";
import { cheminDansEspaces, ESPACES } from "@/lib/espaces";
import { COOKIE, OPTIONS_COOKIE, RENOUVELER_APRES_SECONDES, signerSession } from "@/lib/session";

const EQUIPE = ["ADMIN", "SECRETARIAT", "PRETRE"];

/**
 * À chaque visite :
 * - la session d'une personne connectée est prolongée (elle n'a plus à retaper numéro et mot de passe) ;
 * - espace secrétariat : un compte à accès limité (ex. le bureau de la catéchèse) ne peut ouvrir que ses pages,
 *   vérifié ici à chaque requête, y compris quand on passe d'une page à l'autre sans recharger ;
 * - le chemin demandé est transmis aux pages.
 */
export async function middleware(req: NextRequest) {
  const chemin = req.nextUrl.pathname;
  const token = req.cookies.get(COOKIE)?.value;
  const s = process.env.SESSION_SECRET;
  let renouveler: string | null = null;
  if (token && s && s.length >= 32) {
    const cle = new TextEncoder().encode(s);
    try {
      const { payload } = await jwtVerify(token, cle);
      if (payload.sub) {
        if (chemin.startsWith("/admin")) {
          const u = await db.utilisateur.findUnique({ where: { id: payload.sub }, select: { roles: true, espaces: true } });
          if (u && u.espaces.length && !u.roles.some((r) => EQUIPE.includes(r)) && !cheminDansEspaces(u.espaces, chemin)) {
            const premier = ESPACES.find((e) => u.espaces.includes(e));
            return NextResponse.redirect(new URL(premier ?? "/", req.url));
          }
        }
        const age = Date.now() / 1000 - (payload.iat ?? 0);
        if (age > RENOUVELER_APRES_SECONDES) renouveler = await signerSession(payload.sub, cle);
      }
    } catch {
      // session invalide ou expirée : les pages s'en chargent (retour à la connexion)
    }
  }
  const headers = new Headers(req.headers);
  headers.set("x-chemin", chemin);
  if (renouveler) {
    // Les pages de cette même requête voient déjà la session renouvelée.
    const cookies = req.cookies.getAll().filter((c) => c.name !== COOKIE).map((c) => `${c.name}=${c.value}`);
    headers.set("cookie", [...cookies, `${COOKIE}=${renouveler}`].join("; "));
  }
  const res = NextResponse.next({ request: { headers } });
  if (renouveler) res.cookies.set(COOKIE, renouveler, OPTIONS_COOKIE);
  return res;
}

export const config = {
  // Toutes les pages, sauf les fichiers techniques (images, service worker, etc.).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|hors-ligne.html|icone-|manifest|api/cron).*)"],
  runtime: "nodejs",
};
