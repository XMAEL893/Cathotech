import { db } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { creerSauvegarde } from "@/lib/sauvegarde";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  if (!aUnRole(await utilisateurCourant(), ROLES_GESTION)) return new Response("Accès réservé", { status: 403 });
  // La date est notée avant la copie, pour qu'une sauvegarde restaurée sache qu'elle a été faite.
  const precedente = (await db.parametres.findUnique({ where: { id: 1 } }))?.derniereSauvegarde ?? null;
  await db.parametres.update({ where: { id: 1 }, data: { derniereSauvegarde: new Date() } });
  let fichier: Buffer;
  try {
    fichier = await creerSauvegarde();
  } catch (e) {
    await db.parametres.update({ where: { id: 1 }, data: { derniereSauvegarde: precedente } });
    throw e;
  }
  const jour = new Date().toISOString().slice(0, 10);
  return new Response(new Uint8Array(fichier), {
    headers: { "Content-Type": "application/gzip", "Content-Disposition": `attachment; filename="cathotech-sauvegarde-${jour}.cathotech"`, "Cache-Control": "no-store" },
  });
}
