import { db } from "@/lib/db";
import { utilisateurCourant } from "@/lib/auth";
import { clesVapid } from "@/lib/notifications";

export const dynamic = "force-dynamic";

/** Clé publique nécessaire au téléphone pour s'abonner. */
export async function GET() {
  return Response.json({ cle: (await clesVapid()).publicKey });
}

/** Enregistre (ou met à jour) l'abonnement de cet appareil, rattaché à la personne connectée s'il y en a une. */
export async function POST(req: Request) {
  const corps = (await req.json().catch(() => null)) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null;
  const endpoint = corps?.endpoint;
  const p256dh = corps?.keys?.p256dh;
  const auth = corps?.keys?.auth;
  if (!endpoint || !p256dh || !auth || !/^https:\/\//.test(endpoint) || endpoint.length > 1000) {
    return Response.json({ erreur: "Abonnement invalide" }, { status: 400 });
  }
  const u = await utilisateurCourant();
  await db.abonnementPush.upsert({
    where: { endpoint },
    update: { p256dh, auth, ...(u ? { utilisateurId: u.id } : {}) },
    create: { endpoint, p256dh, auth, utilisateurId: u?.id ?? null },
  });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const corps = (await req.json().catch(() => null)) as { endpoint?: string } | null;
  if (corps?.endpoint) await db.abonnementPush.deleteMany({ where: { endpoint: corps.endpoint } });
  return Response.json({ ok: true });
}
