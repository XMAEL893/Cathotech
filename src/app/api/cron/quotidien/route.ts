import { envoyerRappelsService } from "@/lib/service";
import { rappelerRedevances } from "@/lib/redevances";
import { rappelerLoyers } from "@/lib/loyers";
import { GET as rappelSauvegarde } from "@/app/api/cron/sauvegarde/route";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Tâche du matin (Vercel l'appelle chaque jour) : rappels de service de messe, de sauvegarde et des contributions des mouvements. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Non autorisé", { status: 401 });
  const service = await envoyerRappelsService();
  const sauvegarde = await (await rappelSauvegarde(req)).json();
  const redevances = await rappelerRedevances();
  const loyers = await rappelerLoyers();
  return Response.json({ rappelsService: service, sauvegarde, rappelsContributions: redevances, rappelsLoyers: loyers });
}
