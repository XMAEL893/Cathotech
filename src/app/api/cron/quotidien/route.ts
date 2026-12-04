import { envoyerRappelsService } from "@/lib/service";
import { GET as rappelSauvegarde } from "@/app/api/cron/sauvegarde/route";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Tâche du matin (Vercel l'appelle chaque jour) : rappels de service de messe et de sauvegarde. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Non autorisé", { status: 401 });
  const service = await envoyerRappelsService();
  const sauvegarde = await (await rappelSauvegarde(req)).json();
  return Response.json({ rappelsService: service, sauvegarde });
}
