import Link from "next/link";
import { db } from "@/lib/db";
import { utilisateurCourant } from "@/lib/auth";
import { demanderFunerailles } from "@/app/actions/funerailles";
import { CLASSE_STATUT_FUNERAILLES, LIBELLE_STATUT_FUNERAILLES } from "@/lib/dossiers";
import { de, dateLongue, heure } from "@/lib/format";

export const metadata = { title: "Funérailles" };
export const dynamic = "force-dynamic";

export default async function Funerailles({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const u = await utilisateurCourant();
  const [cebs, dossiers] = await Promise.all([
    db.ceb.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
    u ? db.dossierFunerailles.findMany({ where: { utilisateurId: u.id, statut: { not: "ANNULEES" } }, orderBy: { creeLe: "desc" }, take: 10 }) : [],
  ]);
  return (
    <main className="page page-etroite">
      <h1>Funérailles</h1>
      <p className="muted">Vous avez perdu un proche : toute la communauté s&apos;associe à votre peine. Faites ici la demande de célébration des obsèques ; le secrétariat vous rappelle pour tout organiser.</p>
      {sp.ok && <p className="alerte alerte-ok" role="status">{sp.ok}</p>}
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}

      {dossiers.map((d) => (
        <section className="carte pile" key={d.id}>
          <div className="rangee" style={{ justifyContent: "space-between" }}>
            <h2 style={{ margin: 0 }}>{d.prenomsDefunt} {d.nomDefunt}</h2>
            <span className={CLASSE_STATUT_FUNERAILLES[d.statut]}>{LIBELLE_STATUT_FUNERAILLES[d.statut]}</span>
          </div>
          {d.dateLevee && <span>Levée du corps : {dateLongue(d.dateLevee)} à {heure(d.dateLevee)}</span>}
          {d.dateCelebration && <span>Célébration : {dateLongue(d.dateCelebration)} à {heure(d.dateCelebration)}{d.lieu ? ` · ${d.lieu}` : ""}</span>}
          {d.celebrant && <span className="muted petit">Célébrant : {d.celebrant}</span>}
          <Link className="btn btn-second btn-petit" style={{ alignSelf: "flex-start" }} href={`/messe?intention=${encodeURIComponent(`Pour le repos de l'âme ${de(`${d.prenomsDefunt} ${d.nomDefunt}`)}`)}`}>
            Faire célébrer une messe pour le défunt
          </Link>
        </section>
      ))}

      {u ? (
        <section className="carte">
          <h2>Demander la célébration des obsèques</h2>
          <form action={demanderFunerailles} className="formulaire">
            <strong>Le défunt ou la défunte</strong>
            <div className="form-ligne">
              <label className="champ">Nom<input name="nomDefunt" required /></label>
              <label className="champ">Prénoms<input name="prenomsDefunt" required /></label>
            </div>
            <div className="form-ligne">
              <label className="champ">Sexe<select name="sexe" defaultValue=""><option value="">—</option><option>Masculin</option><option>Féminin</option></select></label>
              <label className="champ">Âge<input name="age" inputMode="numeric" /></label>
              <label className="champ">Date du décès<input type="date" name="dateDeces" /></label>
            </div>
            <label className="champ">CEB<select name="cebId" defaultValue=""><option value="">—</option>{cebs.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
            <strong>Dates souhaitées (à confirmer par la paroisse)</strong>
            <div className="form-ligne">
              <label className="champ">Levée du corps<input type="datetime-local" name="dateLevee" /></label>
              <label className="champ">Messe des obsèques<input type="datetime-local" name="dateCelebration" /></label>
            </div>
            <label className="champ">Lieu d&apos;inhumation<input name="inhumation" placeholder="Cimetière, village…" /></label>
            <strong>Personne à contacter</strong>
            <div className="form-ligne">
              <label className="champ">Nom<input name="contactNom" defaultValue={`${u.prenoms} ${u.nom}`} /></label>
              <label className="champ">Téléphone<input name="contactTel" type="tel" defaultValue={u.telephone} /></label>
            </div>
            <label className="champ">Demandes particulières (facultatif)<textarea name="message" rows={3} placeholder="Chorale, veillée de prière, sacrements reçus avant le décès…" /></label>
            <button className="btn" type="submit">Envoyer la demande</button>
          </form>
        </section>
      ) : (
        <section className="carte pile">
          <p style={{ margin: 0 }}>Connectez-vous pour faire la demande, ou appelez directement le secrétariat.</p>
          <Link href="/connexion?retour=/funerailles" className="btn" style={{ alignSelf: "flex-start" }}>Se connecter</Link>
        </section>
      )}
    </main>
  );
}
