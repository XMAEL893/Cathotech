import Link from "next/link";
import { db, getParametres } from "@/lib/db";
import { creerMesses, copierSemaine, enregistrerAffectations, enregistrerRolesService, supprimerMesse } from "@/app/actions/service";
import { libelleMesse, lundiDe } from "@/lib/service";
import { BoutonImprimer } from "@/components/BoutonImprimer";
import { Message } from "@/components/Message";
import { ChoixPeriode } from "@/components/ChoixPeriode";

export const metadata = { title: "Service de messe" };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const jourCourt = (d: Date) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }).format(d);

export default async function ServiceMesse({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string; semaine?: string }> }) {
  const sp = await searchParams;
  const lundi = lundiDe(sp.semaine && !isNaN(Date.parse(sp.semaine)) ? new Date(`${sp.semaine}T00:00:00Z`) : new Date());
  const dimanche = new Date(lundi.getTime() + 6 * 864e5);
  const suivant = new Date(lundi.getTime() + 7 * 864e5);
  const precedent = new Date(lundi.getTime() - 7 * 864e5);
  const semaine = iso(lundi);
  const [p, messes, comptes, mouvements] = await Promise.all([
    getParametres(),
    db.messeService.findMany({ where: { debut: { gte: lundi, lt: suivant } }, include: { affectations: { include: { utilisateur: { select: { telephone: true } } } } }, orderBy: { debut: "asc" } }),
    db.utilisateur.findMany({ select: { nom: true, prenoms: true, telephone: true }, orderBy: [{ nom: "asc" }, { prenoms: "asc" }] }),
    db.mouvement.findMany({ where: { actif: true }, select: { nom: true }, orderBy: { nom: "asc" } }),
  ]);

  return (
    <>
      <div className="rangee sans-impression" style={{ justifyContent: "space-between" }}>
        <h1 style={{ margin: 0 }}>Service de messe</h1>
        <BoutonImprimer libelle="Imprimer le planning de la semaine" />
      </div>
      <div className="sans-impression"><Message ok={sp.ok} erreur={sp.erreur} /></div>
      <div className="rangee sans-impression" style={{ justifyContent: "space-between", margin: "12px 0 16px" }}>
        <Link className="btn btn-petit btn-second" href={`/admin/service-messe?semaine=${iso(precedent)}`}>← Semaine précédente</Link>
        <ChoixPeriode mode="semaine" valeur={semaine} motif="/admin/service-messe?semaine={d}" libelle={`Semaine du ${jourCourt(lundi)} au ${jourCourt(dimanche)}`} />
        <Link className="btn btn-petit btn-second" href={`/admin/service-messe?semaine=${iso(suivant)}`}>Semaine suivante →</Link>
      </div>

      <datalist id="personnes">
        {mouvements.map((m) => <option key={m.nom} value={m.nom} />)}
        {comptes.map((c) => <option key={c.telephone} value={`${c.prenoms} ${c.nom} · ${c.telephone}`} />)}
      </datalist>

      <div className="impression-seule" style={{ textAlign: "center", marginBottom: 12 }}>
        <strong>Paroisse {p.nomParoisse}</strong><br />Service de messe · semaine du {jourCourt(lundi)} au {jourCourt(dimanche)}
      </div>

      {messes.length === 0 && <p className="carte muted">Aucune messe dans le planning cette semaine. Ajoutez-les ci-dessous, ou recopiez la semaine précédente.</p>}
      <div className="grille">
        {messes.map((m) => {
          const roles = [...new Set([...p.rolesService, ...m.affectations.map((a) => a.role)])];
          return (
            <section className="carte" key={m.id}>
              <h2 style={{ marginBottom: 4, textTransform: "none" }}>{libelleMesse(m).replace(/^./, (c) => c.toUpperCase())}</h2>
              <form action={enregistrerAffectations} className="pile" style={{ gap: 8 }}>
                <input type="hidden" name="messeId" value={m.id} />
                <input type="hidden" name="semaine" value={semaine} />
                {roles.map((r, i) => {
                  const a = m.affectations.find((x) => x.role === r);
                  const valeur = a ? (a.utilisateur ? `${a.nom} · ${a.utilisateur.telephone}` : a.nom) : "";
                  return (
                    <label key={r} className="rangee" style={{ gap: 8, flexWrap: "nowrap" }}>
                      <span style={{ flex: "0 0 140px", fontWeight: 600, fontSize: 14 }}>{r}</span>
                      <input name={`role-${i}`} list="personnes" defaultValue={valeur} placeholder="Personne ou groupe" style={{ minHeight: 38, flex: 1, minWidth: 0 }} />
                      {a && (a.utilisateurId || a.mouvementId) && <span title="Sera prévenu sur son téléphone" aria-label="Prévenu sur son téléphone">🔔</span>}
                    </label>
                  );
                })}
                <details className="sans-impression">
                  <summary className="petit">Titre et remarques</summary>
                  <div className="pile" style={{ gap: 8, marginTop: 8 }}>
                    <input name="libelle" defaultValue={m.libelle ?? ""} placeholder="Titre (ex. Messe des jeunes)" />
                    <input name="notes" defaultValue={m.notes ?? ""} placeholder="Remarques (ex. baptêmes pendant la messe)" />
                  </div>
                </details>
                {m.notes && <span className="petit impression-seule">{m.notes}</span>}
                <div className="rangee sans-impression" style={{ justifyContent: "space-between" }}>
                  <button className="btn btn-petit" type="submit">Enregistrer et prévenir</button>
                </div>
              </form>
              <form action={supprimerMesse} className="sans-impression" style={{ marginTop: 6 }}>
                <input type="hidden" name="messeId" value={m.id} /><input type="hidden" name="semaine" value={semaine} />
                <button className="btn btn-petit btn-danger" type="submit">Retirer cette messe</button>
              </form>
            </section>
          );
        })}
      </div>

      <div className="grille sans-impression" style={{ marginTop: 20 }}>
        <section className="carte">
          <h2>Ajouter des messes</h2>
          <form action={creerMesses} className="formulaire">
            <input type="hidden" name="semaine" value={semaine} />
            <div className="form-ligne">
              <label className="champ">Date<input type="date" name="date" defaultValue={iso(dimanche)} required /></label>
              <label className="champ">Heures<input name="heures" placeholder="ex. 7h00, 9h30, 18h00" required /></label>
            </div>
            <div className="form-ligne">
              <label className="champ">Titre (facultatif)<input name="libelle" placeholder="ex. Messe des jeunes" /></label>
              <label className="champ">Répéter
                <select name="repeter" defaultValue="1">{[1, 2, 4, 8, 12].map((n) => <option key={n} value={n}>{n === 1 ? "Une seule fois" : `Chaque semaine pendant ${n} semaines`}</option>)}</select>
              </label>
            </div>
            <button className="btn" type="submit">Ajouter</button>
          </form>
          {messes.length > 0 && (
            <form action={copierSemaine} style={{ marginTop: 12 }}>
              <input type="hidden" name="semaine" value={semaine} />
              <button className="btn btn-second" type="submit">Recopier cette semaine sur la suivante</button>
            </form>
          )}
        </section>
        <section className="carte">
          <h2>Comment ça marche</h2>
          <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
            <li>Tapez un nom : la liste propose les paroissiens inscrits et les mouvements (chorales, servants…).</li>
            <li>Une personne choisie dans la liste reçoit une notification ; pour un mouvement, ses responsables et ses membres inscrits sont prévenus.</li>
            <li>Tout le monde reçoit un <strong>rappel la veille</strong> au matin.</li>
            <li>Un nom tapé librement s&apos;affiche dans le planning, sans notification.</li>
          </ul>
          <details style={{ marginTop: 12 }}>
            <summary><strong>Modifier la liste des services</strong></summary>
            <form action={enregistrerRolesService} className="formulaire" style={{ marginTop: 8 }}>
              <input type="hidden" name="semaine" value={semaine} />
              <label className="champ">Un service par ligne<textarea name="roles" rows={8} defaultValue={p.rolesService.join("\n")} /></label>
              <button className="btn btn-second" type="submit">Enregistrer</button>
            </form>
          </details>
        </section>
      </div>
    </>
  );
}
