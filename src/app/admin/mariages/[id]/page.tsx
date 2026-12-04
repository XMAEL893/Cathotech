import Link from "next/link";
import { notFound } from "next/navigation";
import { db, getParametres } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { mettreAJourMariage, publierBans } from "@/app/actions/mariages";
import { CLASSE_STATUT_MARIAGE, LIBELLE_STATUT_MARIAGE } from "@/lib/dossiers";
import { dateCourte, dateIso } from "@/lib/format";
import { Message } from "@/components/Message";

export const metadata = { title: "Dossier de mariage" };

export default async function DossierMariage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const [p, d, u] = await Promise.all([getParametres(), db.dossierMariage.findUnique({ where: { id }, include: { utilisateur: true, acte: true } }), utilisateurCourant()]);
  if (!d) notFound();
  const autresPieces = d.piecesRecues.filter((x) => !p.piecesMariage.includes(x));
  const lienRegistre = `/admin/sacrements/nouveau?registre=mariages&nom=${encodeURIComponent(d.nomEpoux)}&prenoms=${encodeURIComponent(d.prenomsEpoux)}&conjointNom=${encodeURIComponent(d.nomEpouse)}&conjointPrenoms=${encodeURIComponent(d.prenomsEpouse)}&dateCelebration=${d.dateSouhaitee ? dateIso(d.dateSouhaitee) : ""}&celebrant=${encodeURIComponent(d.celebrant ?? "")}&lien=mariage:${d.id}`;
  return (
    <>
      <Link href="/admin/mariages">← Dossiers de mariage</Link>
      <div className="rangee" style={{ justifyContent: "space-between" }}>
        <h1>{d.prenomsEpoux} {d.nomEpoux} &amp; {d.prenomsEpouse} {d.nomEpouse}</h1>
        <span className={CLASSE_STATUT_MARIAGE[d.statut]}>{LIBELLE_STATUT_MARIAGE[d.statut]}</span>
      </div>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <p className="muted">
        Dossier {d.reference} ouvert le {dateCourte(d.creeLe)}{d.utilisateur ? ` par ${d.utilisateur.prenoms} ${d.utilisateur.nom} (${d.utilisateur.telephone})` : ""}
        {d.telEpoux ? ` · fiancé : ${d.telEpoux}` : ""}{d.telEpouse ? ` · fiancée : ${d.telEpouse}` : ""}
      </p>
      {d.message && <p className="alerte alerte-info">Message des fiancés : {d.message}</p>}

      <form action={mettreAJourMariage} className="pile" style={{ gap: 18 }}>
        <input type="hidden" name="id" value={d.id} />
        <div className="grille">
          <section className="carte formulaire">
            <h2>Célébration</h2>
            <div className="form-ligne">
              <label className="champ">Date<input type="date" name="dateSouhaitee" defaultValue={d.dateSouhaitee ? dateIso(d.dateSouhaitee) : ""} /></label>
              <label className="champ">Heure<input name="heure" defaultValue={d.heure ?? ""} placeholder="ex. 10h00" /></label>
            </div>
            <label className="champ">Lieu<input name="lieu" defaultValue={d.lieu ?? ""} placeholder="Église paroissiale" /></label>
            <label className="champ">Célébrant<input name="celebrant" defaultValue={d.celebrant ?? ""} placeholder="Père …" /></label>
            <label className="champ">Avancement
              <select name="statut" defaultValue={d.statut}>{Object.entries(LIBELLE_STATUT_MARIAGE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
            <label className="champ">Remarques internes (non visibles par les fiancés)<textarea name="notes" rows={3} defaultValue={d.notes ?? ""} /></label>
          </section>
          <section className="carte">
            <h2>Pièces reçues</h2>
            <div className="pile" style={{ gap: 6 }}>
              {p.piecesMariage.map((x, i) => (
                <label className="choix" key={x} style={{ minHeight: 44 }}><span className="petit">{x}</span><input type="checkbox" name={`piece-${i}`} defaultChecked={d.piecesRecues.includes(x)} /></label>
              ))}
              {autresPieces.length > 0 && <span className="muted petit">Aussi reçu : {autresPieces.join(", ")}</span>}
            </div>
            <h2 style={{ marginTop: 18 }}>Étapes faites</h2>
            <div className="pile" style={{ gap: 6 }}>
              {p.etapesMariage.map((x, i) => (
                <label className="choix" key={x} style={{ minHeight: 44 }}><span className="petit">{x}</span><input type="checkbox" name={`etape-${i}`} defaultChecked={d.etapesFaites.includes(x)} /></label>
              ))}
            </div>
          </section>
        </div>
        <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer le dossier</button>
      </form>

      <div className="grille" style={{ marginTop: 20 }}>
        <section className="carte pile">
          <h2>Publication des bans</h2>
          {d.bansPubliesLe ? <p style={{ margin: 0 }}>Publiés le {dateCourte(d.bansPubliesLe)} dans les annonces.</p> : <p className="muted" style={{ margin: 0 }}>Publie l&apos;annonce officielle dans l&apos;application jusqu&apos;au jour du mariage. Lisez-la aussi à la messe trois dimanches de suite.</p>}
          <form action={publierBans}><input type="hidden" name="id" value={d.id} /><button className="btn btn-second" type="submit">{d.bansPubliesLe ? "Publier à nouveau" : "Publier les bans"}</button></form>
        </section>
        <section className="carte pile">
          <h2>Registre des mariages</h2>
          {d.acte ? (
            <p style={{ margin: 0 }}>Inscrit au registre : <Link href={`/admin/sacrements/${d.acte.id}`}>acte {d.acte.numero}</Link>.</p>
          ) : aUnRole(u, ROLES_GESTION) ? (
            <>
              <p className="muted" style={{ margin: 0 }}>Après la célébration, inscrivez le mariage au registre : le formulaire est déjà rempli avec les noms et la date, et le dossier sera clôturé.</p>
              <Link className="btn" href={lienRegistre} style={{ alignSelf: "flex-start" }}>Inscrire au registre</Link>
            </>
          ) : <p className="muted" style={{ margin: 0 }}>Le secrétariat l&apos;inscrira au registre après la célébration.</p>}
        </section>
      </div>
    </>
  );
}
