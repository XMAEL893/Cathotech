import { db } from "@/lib/db";
import { notifierUtilisateur } from "@/lib/notifications";

export const dynamic = "force-dynamic";

/** Appelé chaque jour par Vercel : rappelle au secrétariat de télécharger la sauvegarde si elle date de plus de 7 jours. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Non autorisé", { status: 401 });
  const p = await db.parametres.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  const ilYa = (d: Date | null, jours: number) => !d || d.getTime() < Date.now() - jours * 864e5;
  if (!ilYa(p.derniereSauvegarde, 7) || !ilYa(p.rappelSauvegarde, 6.5)) return Response.json({ rappel: false });
  const equipe = await db.utilisateur.findMany({ where: { roles: { hasSome: ["ADMIN", "SECRETARIAT"] } }, select: { id: true } });
  for (const u of equipe) {
    await notifierUtilisateur(u.id, { titre: "Sauvegarde de la semaine", corps: "Téléchargez la sauvegarde des données de la paroisse et gardez-la en lieu sûr.", url: "/admin/sauvegarde" });
  }
  await db.parametres.update({ where: { id: 1 }, data: { rappelSauvegarde: new Date() } });
  return Response.json({ rappel: true, destinataires: equipe.length });
}
