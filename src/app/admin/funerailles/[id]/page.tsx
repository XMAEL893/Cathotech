import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { annoncerDeces, mettreAJourFunerailles } from "@/app/actions/funerailles";
import { CLASSE_STATUT_FUNERAILLES, LIBELLE_STATUT_FUNERAILLES } from "@/lib/dossiers";
import { dateCourte, dateIso } from "@/lib/format";
import { Message } from "@/components/Message";

export const metadata = { title: "Funérailles" };

const local = (d: Date | null) => (d ? d.toISOString().slice(0, 16) : "");

export default async function DossierFunerailles({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const [d, cebs, u] = await Promise.all([
    db.dossierFunerailles.findUnique({ where: { id }, include: { acte: true } }),
    db.ceb.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
    utilisateurCourant(),
  ]);
  if (!d) notFound();
  const messes = await db.demandeMesse.count({ where: { intention: { contains: d.nomDefunt, mode: "insensitive" }, statut: { notIn: ["EN_ATTENTE_PAIEMENT", "ANNULEE"] } } });
  const lienRegistre = `/admin/sacrements/nouveau?registre=funerailles&nom=${encodeURIComponent(d.nomDefunt)}&prenoms=${encodeURIComponent(d.prenomsDefunt)}&dateCelebration=${d.dateCelebration ? dateIso(d.dateCelebration) : ""}&dateDeces=${d.dateDeces ? dateIso(d.dateDeces) : ""}&celebrant=${encodeURIComponent(d.celebrant ?? "")}&lien=funerailles:${d.id}`;
  return (
    <>
      <Link href="/admin/funerailles">← Funérailles</Link>
      <div className="rangee" style={{ justifyContent: "space-between" }}>
        <h1>{d.prenomsDefunt} {d.nomDefunt}</h1>
        <span className={CLASSE_STATUT_FUNERAILLES[d.statut]}>{LIBELLE_STATUT_FUNERAILLES[d.statut]}</span>
      </div>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <p className="muted">
        {d.reference} · demande du {dateCourte(d.creeLe)} · {[d.sexe, d.age && `${d.age} ans`, d.dateDeces && `décédé(e) le ${dateCourte(d.dateDeces)}`].filter(Boolean).join(" · ")}
        <br />Contact : <strong>{d.contactNom}</strong> · <a href={`tel:${d.contactTel}`}>{d.contactTel}</a>
      </p>
      {d.message && <p className="alerte alerte-info">Demande de la famille : {d.message}</p>}

      <div className="grille">
        <section className="carte">
          <h2>Organisation</h2>
          <form action={mettreAJourFunerailles} className="formulaire">
            <input type="hidden" name="id" value={d.id} />
            <div className="form-ligne">
              <label className="champ">Levée du corps<input type="datetime-local" name="dateLevee" defaultValue={local(d.dateLevee)} /></label>
              <label className="champ">Messe des obsèques<input type="datetime-local" name="dateCelebration" defaultValue={local(d.dateCelebration)} /></label>
            </div>
            <div className="form-ligne">
              <label className="champ">Lieu de la célébration<input name="lieu" defaultValue={d.lieu ?? ""} placeholder="Église paroissiale" /></label>
              <label className="champ">Inhumation<input name="inhumation" defaultValue={d.inhumation ?? ""} /></label>
            </div>
            <div className="form-ligne">
              <label className="champ">Célébrant<input name="celebrant" defaultValue={d.celebrant ?? ""} placeholder="Père …" /></label>
              <label className="champ">CEB<select name="cebId" defaultValue={d.cebId ?? ""}><option value="">—</option>{cebs.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
            </div>
            <label className="champ">Avancement
              <select name="statut" defaultValue={d.statut}>{Object.entries(LIBELLE_STATUT_FUNERAILLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
            <label className="champ">Remarques internes<textarea name="notes" rows={3} defaultValue={d.notes ?? ""} /></label>
            <button className="btn" type="submit">Enregistrer</button>
            <p className="muted petit" style={{ margin: 0 }}>Quand vous passez à « Confirmées », la famille est prévenue avec la date et l&apos;heure.</p>
          </form>
        </section>
        <div className="pile" style={{ gap: 18 }}>
          <section className="carte pile">
            <h2>Avis de décès</h2>
            <p className="muted" style={{ margin: 0 }}>Publie l&apos;avis dans les annonces, ajoute les obsèques au programme de l&apos;église, et prévient les membres de la CEB sur leur téléphone.</p>
            <form action={annoncerDeces}><input type="hidden" name="id" value={d.id} /><button className="btn btn-second" type="submit">Publier l&apos;avis de décès</button></form>
          </section>
          <section className="carte pile">
            <h2>Messes pour le défunt</h2>
            <p style={{ margin: 0 }}>{messes} demande(s) de messe mentionnent « {d.nomDefunt} ».</p>
            <Link href={`/admin/demandes?vue=toutes`} className="petit">Voir les demandes de messe</Link>
          </section>
          <section className="carte pile">
            <h2>Registre des funérailles</h2>
            {d.acte ? (
              <p style={{ margin: 0 }}>Inscrit au registre : <Link href={`/admin/sacrements/${d.acte.id}`}>acte {d.acte.numero}</Link>.</p>
            ) : aUnRole(u, ROLES_GESTION) ? (
              <Link className="btn" href={lienRegistre} style={{ alignSelf: "flex-start" }}>Inscrire au registre</Link>
            ) : <p className="muted" style={{ margin: 0 }}>Le secrétariat l&apos;inscrira au registre.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
