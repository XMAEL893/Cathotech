import { db } from "@/lib/db";
import { annulerCreneau, creerCreneaux } from "@/app/actions/priere";
import { dateIso, dateLongue, heure, jourUtc } from "@/lib/format";
import { Message } from "@/components/Message";

export const metadata = { title: "Rendez-vous" };

export default async function RendezVousAdmin({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const creneaux = await db.creneauRendezVous.findMany({
    where: { debut: { gte: jourUtc() } },
    include: { reservePar: { select: { prenoms: true, nom: true, telephone: true } } },
    orderBy: { debut: "asc" },
    take: 300,
  });
  const reserves = creneaux.filter((c) => c.reserveParId && !c.annule);
  const libres = creneaux.filter((c) => !c.reserveParId && !c.annule);
  return (
    <>
      <h1>Rendez-vous avec les prêtres</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <div className="grille">
        <section className="carte">
          <h2>Rendez-vous pris ({reserves.length})</h2>
          {reserves.length === 0 && <p className="muted">Aucun rendez-vous à venir.</p>}
          {reserves.map((c) => (
            <div className="ligne" key={c.id}>
              <div className="pile">
                <strong>{dateLongue(c.debut)} · {heure(c.debut)}</strong>
                <span className="petit">{c.reservePar?.prenoms} {c.reservePar?.nom} · {c.reservePar?.telephone}</span>
                <span className="muted petit">{c.pretre}{c.motif ? ` · ${c.motif}` : ""}</span>
              </div>
              <form action={annulerCreneau}><input type="hidden" name="id" value={c.id} /><button className="btn btn-petit btn-danger" type="submit">Annuler</button></form>
            </div>
          ))}
        </section>
        <section className="carte">
          <h2>Ouvrir des créneaux</h2>
          <form action={creerCreneaux} className="formulaire">
            <div className="form-ligne">
              <label className="champ">Prêtre<input name="pretre" placeholder="Père …" required /></label>
              <label className="champ">Lieu<input name="lieu" placeholder="Bureau paroissial" /></label>
            </div>
            <div className="form-ligne">
              <label className="champ">Date<input type="date" name="date" defaultValue={dateIso(jourUtc())} required /></label>
              <label className="champ">De<input type="time" name="de" defaultValue="16:00" required /></label>
              <label className="champ">À<input type="time" name="a" defaultValue="18:00" required /></label>
            </div>
            <div className="form-ligne">
              <label className="champ">Durée d&apos;un rendez-vous<select name="duree" defaultValue="30"><option value="15">15 min</option><option value="20">20 min</option><option value="30">30 min</option><option value="45">45 min</option><option value="60">1 h</option></select></label>
              <label className="champ">Répéter chaque semaine<select name="semaines" defaultValue="1">{[1, 2, 4, 8, 12].map((n) => <option key={n} value={n}>{n === 1 ? "Non" : `${n} semaines`}</option>)}</select></label>
            </div>
            <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Ouvrir les créneaux</button>
          </form>
        </section>
      </div>
      <section className="carte">
        <h2>Créneaux libres ({libres.length})</h2>
        <div className="rangee" style={{ gap: 6 }}>
          {libres.map((c) => (
            <form action={annulerCreneau} key={c.id} className="puce">
              <input type="hidden" name="id" value={c.id} />
              <span>{dateLongue(c.debut).split(" ").slice(0, 3).join(" ")} {heure(c.debut)} · {c.pretre}</span>
              <button type="submit" aria-label="Supprimer ce créneau" style={{ border: 0, background: "transparent", cursor: "pointer", color: "var(--rouge)", fontSize: 16, minHeight: 28 }}>×</button>
            </form>
          ))}
        </div>
      </section>
    </>
  );
}
