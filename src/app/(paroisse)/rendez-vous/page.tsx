import Link from "next/link";
import { db } from "@/lib/db";
import { utilisateurCourant } from "@/lib/auth";
import { annulerMonRendezVous, reserverCreneau } from "@/app/actions/priere";
import { dateLongue, heure } from "@/lib/format";

export const metadata = { title: "Rendez-vous avec un prêtre" };
export const dynamic = "force-dynamic";

const MOTIFS = ["Confession", "Conseil, accompagnement", "Préparation au mariage", "Préparation au baptême", "Bénédiction (maison, véhicule…)", "Autre"];

export default async function RendezVous({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const u = await utilisateurCourant();
  const maintenant = new Date();
  const [libres, mesRdv] = await Promise.all([
    db.creneauRendezVous.findMany({ where: { reserveParId: null, annule: false, debut: { gt: maintenant } }, orderBy: { debut: "asc" }, take: 60 }),
    u ? db.creneauRendezVous.findMany({ where: { reserveParId: u.id, debut: { gt: new Date(maintenant.getTime() - 86400000) } }, orderBy: { debut: "asc" } }) : [],
  ]);
  // Regrouper les créneaux libres par jour
  const parJour = new Map<string, typeof libres>();
  for (const c of libres) {
    const k = c.debut.toISOString().slice(0, 10);
    parJour.set(k, [...(parJour.get(k) ?? []), c]);
  }
  return (
    <main className="page page-etroite">
      <h1>Rendez-vous avec un prêtre</h1>
      {sp.ok && <p className="alerte alerte-ok" role="status">{sp.ok}</p>}
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}
      {mesRdv.length > 0 && (
        <section className="carte">
          <h2>Mes rendez-vous</h2>
          {mesRdv.map((r) => (
            <div className="ligne" key={r.id}>
              <div className="pile">
                <strong>{dateLongue(r.debut)} à {heure(r.debut)}</strong>
                <span className="muted petit">{r.pretre}{r.lieu ? ` · ${r.lieu}` : ""}{r.motif ? ` · ${r.motif}` : ""}</span>
                {r.annule && <span className="pill pill-attente" style={{ alignSelf: "flex-start" }}>Annulé par la paroisse</span>}
              </div>
              {!r.annule && (
                <form action={annulerMonRendezVous}><input type="hidden" name="id" value={r.id} /><button className="btn btn-petit btn-danger" type="submit">Annuler</button></form>
              )}
            </div>
          ))}
        </section>
      )}
      {!u && <Link className="btn" href="/connexion?retour=/rendez-vous">Se connecter pour prendre rendez-vous</Link>}
      <h2>Créneaux disponibles</h2>
      {parJour.size === 0 && <p className="muted">Aucun créneau ouvert pour le moment. Réessayez plus tard ou contactez le secrétariat.</p>}
      {Array.from(parJour.entries()).map(([jour, creneaux]) => (
        <section className="carte" key={jour}>
          <h2 style={{ textTransform: "capitalize" }}>{dateLongue(creneaux[0].debut)}</h2>
          {creneaux.map((c) => (
            <details key={c.id} style={{ borderTop: "1px solid var(--ligne)", padding: "8px 0" }}>
              <summary style={{ cursor: "pointer" }}><strong>{heure(c.debut)}</strong> · {c.pretre}{c.lieu ? ` · ${c.lieu}` : ""} ({c.dureeMin} min)</summary>
              {u && (
                <form action={reserverCreneau} className="formulaire" style={{ marginTop: 8 }}>
                  <input type="hidden" name="id" value={c.id} />
                  <label className="champ">Motif<select name="motif">{MOTIFS.map((m) => <option key={m}>{m}</option>)}</select></label>
                  <button className="btn btn-petit" type="submit" style={{ alignSelf: "flex-start" }}>Réserver ce créneau</button>
                </form>
              )}
            </details>
          ))}
        </section>
      ))}
    </main>
  );
}
