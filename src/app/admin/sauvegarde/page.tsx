import { getParametres } from "@/lib/db";
import { aUnRole, exigerRole, ROLES_GESTION } from "@/lib/auth";
import { Message } from "@/components/Message";

export const metadata = { title: "Sauvegarde des données" };

const dateHeure = (d: Date) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Abidjan" }).format(d);

export default async function Sauvegarde({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const u = await exigerRole(ROLES_GESTION);
  const p = await getParametres();
  const jours = p.derniereSauvegarde ? Math.floor((Date.now() - p.derniereSauvegarde.getTime()) / 864e5) : null;
  const enRetard = jours === null || jours >= 7;
  return (
    <>
      <h1>Sauvegarde des données</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <div className="grille">
        <section className="carte pile">
          <h2>Télécharger une sauvegarde</h2>
          <p>
            Un seul fichier contient <strong>toutes</strong> les données de la paroisse : comptes, demandes de messe, registres des sacrements,
            catéchèse, finances, comptabilité, réservations, annonces et réglages.
          </p>
          <p className={enRetard ? "alerte alerte-info" : "alerte alerte-ok"} style={{ margin: 0 }}>
            {p.derniereSauvegarde ? `Dernière sauvegarde : ${dateHeure(p.derniereSauvegarde)}${jours ? ` (il y a ${jours} jour${jours > 1 ? "s" : ""})` : " (aujourd'hui)"}.` : "Aucune sauvegarde téléchargée pour l'instant."}
          </p>
          <a className="btn" href="/admin/sauvegarde/telecharger" style={{ alignSelf: "flex-start" }}>Télécharger la sauvegarde</a>
          <p className="muted petit" style={{ margin: 0 }}>
            Faites-le au moins une fois par semaine. Si la sauvegarde a plus de 7 jours, le secrétariat et l&apos;administrateur reçoivent un rappel sur leur téléphone (si les notifications sont activées).
          </p>
        </section>
        <section className="carte pile">
          <h2>Où la garder ?</h2>
          <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
            <li>Sur une <strong>clé USB</strong> rangée au presbytère.</li>
            <li>Dans <strong>Google Drive</strong> ou un autre espace en ligne du compte de la paroisse.</li>
            <li>Gardez les <strong>4 dernières</strong> au moins, et supprimez les plus anciennes.</li>
          </ul>
          <p className="muted petit" style={{ margin: 0 }}>
            Le fichier contient des informations personnelles des paroissiens. Les mots de passe y sont chiffrés, mais ne l&apos;envoyez pas sur WhatsApp ni à des personnes extérieures.
          </p>
        </section>
      </div>
      {aUnRole(u, ["ADMIN"]) && (
        <section className="carte pile" style={{ marginTop: 20 }}>
          <h2>Restaurer une sauvegarde</h2>
          <p>
            À utiliser seulement en cas de problème grave (données effacées par erreur, changement d&apos;hébergement).
            <strong> Toutes les données actuelles seront remplacées</strong> par celles du fichier : ce qui a été saisi après la date de la sauvegarde sera perdu.
          </p>
          <form action="/admin/sauvegarde/restaurer" method="post" encType="multipart/form-data" className="pile" style={{ maxWidth: 520 }}>
            <label className="champ">Fichier de sauvegarde (.cathotech)<input type="file" name="fichier" accept=".cathotech,.gz,.json" required /></label>
            <label className="champ">Pour confirmer, tapez RESTAURER<input name="confirmation" autoComplete="off" required /></label>
            <button className="btn btn-danger" type="submit" style={{ alignSelf: "flex-start" }}>Restaurer cette sauvegarde</button>
          </form>
        </section>
      )}
    </>
  );
}
