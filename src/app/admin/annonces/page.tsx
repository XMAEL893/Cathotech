import { db, getParametres } from "@/lib/db";
import { publierAnnonce, renvoyerAnnonce, supprimerAnnonce } from "@/app/actions/annonces";
import { smsConfigure } from "@/lib/notifications";
import { dateCourte, dateLongue } from "@/lib/format";
import { Message } from "@/components/Message";

export const metadata = { title: "Annonces et notifications" };

function ChoixPublic({ cebs, mouvements }: { cebs: { id: string; nom: string }[]; mouvements: { id: string; nom: string }[] }) {
  return (
    <label className="champ">Destinataires
      <select name="cible" defaultValue="TOUS">
        <option value="TOUS">Toute la paroisse</option>
        {cebs.length > 0 && <optgroup label="Une CEB">{cebs.map((c) => <option key={c.id} value={`CEB:${c.id}`}>{c.nom}</option>)}</optgroup>}
        {mouvements.length > 0 && <optgroup label="Un mouvement ou une chorale">{mouvements.map((m) => <option key={m.id} value={`MVT:${m.id}`}>{m.nom}</option>)}</optgroup>}
      </select>
    </label>
  );
}

export default async function Annonces({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const [p, annonces, cebs, mouvements, nbAppareils] = await Promise.all([
    getParametres(),
    db.annonce.findMany({ orderBy: { publieLe: "desc" }, take: 50, include: { envois: { orderBy: { creeLe: "desc" } } } }),
    db.ceb.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
    db.mouvement.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
    db.abonnementPush.count(),
  ]);
  const sms = smsConfigure();
  const site = process.env.APP_URL ?? "";
  const whatsapp = (titre: string, contenu: string) =>
    `https://wa.me/?text=${encodeURIComponent(`*${titre}*\n\n${contenu}\n\n— Paroisse ${p.nomParoisse}${site.startsWith("https://") ? `\n${site}` : ""}`)}`;

  return (
    <>
      <h1>Annonces et notifications</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <div className="grille">
        <section className="carte">
          <h2>Publier une annonce</h2>
          <form action={publierAnnonce} className="formulaire">
            <label className="champ">Titre<input name="titre" required /></label>
            <label className="champ">Texte<textarea name="contenu" rows={4} required /></label>
            <label className="champ">Visible jusqu&apos;au (facultatif)<input type="date" name="expireLe" /></label>
            <ChoixPublic cebs={cebs} mouvements={mouvements} />
            <label className="choix"><input type="checkbox" name="push" defaultChecked /><span>Notification sur les téléphones ({nbAppareils} appareil{nbAppareils > 1 ? "s" : ""} abonné{nbAppareils > 1 ? "s" : ""}, gratuit)</span></label>
            <label className="choix"><input type="checkbox" name="sms" /><span>SMS{sms ? " (payant, selon votre forfait Orange)" : " (service pas encore configuré)"}</span></label>
            <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Publier</button>
          </form>
        </section>
        <section className="carte">
          <h2>Comment les paroissiens sont prévenus</h2>
          <p><strong>Sur l&apos;application</strong> : toute annonce publiée apparaît sur la page d&apos;accueil.</p>
          <p><strong>Notification sur le téléphone</strong> : gratuite. Chaque paroissien l&apos;active une fois avec le bouton « Recevoir les annonces sur ce téléphone » de la page d&apos;accueil. Pour une CEB ou un mouvement, seules les personnes ayant un compte rattaché la reçoivent.</p>
          <p><strong>WhatsApp</strong> : le bouton « Partager sur WhatsApp » de chaque annonce ouvre WhatsApp avec le texte prêt ; choisissez le groupe de la paroisse, de la CEB ou du mouvement.</p>
          <p><strong>SMS</strong> : envoyés aux numéros des comptes, des familles et des membres. {sms ? "Le service est configuré." : "Pour l'activer, il faut un compte Orange SMS API (developer.orange.com) ; les identifiants sont à ajouter dans Vercel. En attendant, l'application indique combien de numéros auraient été concernés."}</p>
        </section>
      </div>

      <h2>Annonces publiées</h2>
      <div className="grille">
        {annonces.map((a) => (
          <section className="carte" key={a.id}>
            <h2>{a.titre}</h2>
            <p style={{ whiteSpace: "pre-line" }}>{a.contenu}</p>
            <p className="muted petit">Publiée le {dateLongue(a.publieLe)}{a.expireLe ? ` · visible jusqu'au ${dateLongue(a.expireLe)}` : ""}</p>
            {a.envois.length > 0 && (
              <ul className="muted petit" style={{ margin: 0, paddingLeft: 18 }}>
                {a.envois.map((e) => (
                  <li key={e.id}>
                    {dateCourte(e.creeLe)} · {e.canal === "PUSH" ? "Notification" : "SMS"} · {e.public} :{" "}
                    {e.simulation ? `non envoyé (${e.destinataires} numéro(s))` : `${e.reussis}/${e.destinataires}`}
                  </li>
                ))}
              </ul>
            )}
            <div className="rangee">
              <a className="btn btn-petit" href={whatsapp(a.titre, a.contenu)} target="_blank" rel="noopener noreferrer">Partager sur WhatsApp</a>
              <form action={supprimerAnnonce}><input type="hidden" name="id" value={a.id} /><button className="btn btn-petit btn-danger" type="submit">Supprimer</button></form>
            </div>
            <details>
              <summary style={{ cursor: "pointer" }} className="petit">Envoyer à nouveau</summary>
              <form action={renvoyerAnnonce} className="formulaire" style={{ marginTop: 8 }}>
                <input type="hidden" name="id" value={a.id} />
                <ChoixPublic cebs={cebs} mouvements={mouvements} />
                <label className="choix"><input type="checkbox" name="push" defaultChecked /><span>Notification</span></label>
                <label className="choix"><input type="checkbox" name="sms" /><span>SMS</span></label>
                <button className="btn btn-petit btn-second" type="submit" style={{ alignSelf: "flex-start" }}>Envoyer</button>
              </form>
            </details>
          </section>
        ))}
      </div>
    </>
  );
}
