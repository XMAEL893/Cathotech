import { aUnRole, utilisateurCourant } from "@/lib/auth";
import { lireSauvegarde, restaurerSauvegarde } from "@/lib/sauvegarde";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const retour = (req: Request, cle: "ok" | "erreur", msg: string) =>
  Response.redirect(new URL(`/admin/sauvegarde?${cle}=${encodeURIComponent(msg)}`, req.url), 303);

export async function POST(req: Request) {
  if (!aUnRole(await utilisateurCourant(), ["ADMIN"])) return retour(req, "erreur", "Seul l'administrateur peut restaurer une sauvegarde.");
  const form = await req.formData();
  if (String(form.get("confirmation") ?? "").trim().toUpperCase() !== "RESTAURER") return retour(req, "erreur", "Tapez RESTAURER dans la case pour confirmer.");
  const f = form.get("fichier");
  if (!(f instanceof File) || f.size === 0) return retour(req, "erreur", "Choisissez le fichier de sauvegarde.");
  try {
    const s = lireSauvegarde(Buffer.from(await f.arrayBuffer()));
    const n = await restaurerSauvegarde(s);
    const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Abidjan" }).format(new Date(s.creeLe));
    return retour(req, "ok", `Sauvegarde du ${date} restaurée (${n} enregistrements). Si vous êtes déconnecté, reconnectez-vous.`);
  } catch (e) {
    console.error(e);
    return retour(req, "erreur", e instanceof Error && /sauvegarde|fichier|version|logiciel/i.test(e.message) ? e.message : "La restauration a échoué. Rien n'a été modifié.");
  }
}
