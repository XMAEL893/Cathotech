import { db } from "@/lib/db";
import { changerEtatMalade, compteRenduVisite, enregistrerMalade, planifierVisite } from "@/app/actions/malades";
import { dateCourte, dateIso, jourUtc } from "@/lib/format";
import { Message } from "@/components/Message";

export const metadata = { title: "Malades à visiter" };

export default async function Malades({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string; anciens?: string }> }) {
  const sp = await searchParams;
  const anciens = sp.anciens === "1";
  const aujourdhui = jourUtc();
  const [malades, cebs, aFaire] = await Promise.all([
    db.malade.findMany({
      where: { actif: !anciens },
      include: { ceb: true, visites: { orderBy: { date: "desc" }, take: 5 } },
      orderBy: [{ nom: "asc" }],
    }),
    db.ceb.findMany({ where: { actif: true }, orderBy: { nom: "asc" } }),
    db.visiteMalade.findMany({ where: { faite: false, malade: { actif: true } }, include: { malade: true }, orderBy: { date: "asc" } }),
  ]);
  const derniere = (m: (typeof malades)[number]) => m.visites.find((v) => v.faite);

  return (
    <>
      <h1>Malades à visiter</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <p className="muted">Les paroissiens peuvent aussi signaler un malade depuis l&apos;application : il apparaît ici automatiquement.</p>

      <div className="grille">
        <section className="carte">
          <h2>Visites prévues ({aFaire.length})</h2>
          {aFaire.length === 0 && <p className="muted">Aucune visite prévue.</p>}
          {aFaire.map((v) => (
            <details key={v.id} style={{ borderTop: "1px solid var(--ligne)", padding: "10px 0" }}>
              <summary style={{ cursor: "pointer" }}>
                <strong>{dateCourte(v.date)}</strong> · {v.malade.prenoms} {v.malade.nom}{v.visiteur ? ` · ${v.visiteur}` : ""}
                {v.date < aujourdhui && <span className="pill pill-attente" style={{ marginLeft: 8 }}>en retard</span>}
              </summary>
              <form action={compteRenduVisite} className="formulaire" style={{ marginTop: 10 }}>
                <input type="hidden" name="id" value={v.id} />
                <div className="rangee" style={{ gap: 6 }}>
                  <label className="choix" style={{ minHeight: 40, padding: "0 10px" }}><input type="checkbox" name="communion" />Communion portée</label>
                  <label className="choix" style={{ minHeight: 40, padding: "0 10px" }}><input type="checkbox" name="confession" />Confession</label>
                  <label className="choix" style={{ minHeight: 40, padding: "0 10px" }}><input type="checkbox" name="onction" />Onction des malades</label>
                </div>
                <label className="champ">Visité par<input name="visiteur" defaultValue={v.visiteur ?? ""} /></label>
                <label className="champ">Compte rendu<textarea name="notes" rows={2} /></label>
                <button className="btn btn-petit" type="submit" style={{ alignSelf: "flex-start" }}>Marquer la visite comme faite</button>
              </form>
            </details>
          ))}
        </section>

        <section className="carte">
          <h2>Ajouter un malade</h2>
          <form action={enregistrerMalade} className="formulaire">
            <div className="form-ligne">
              <label className="champ">Nom<input name="nom" required /></label>
              <label className="champ">Prénoms<input name="prenoms" required /></label>
            </div>
            <div className="form-ligne">
              <label className="champ">Téléphone<input name="telephone" type="tel" /></label>
              <label className="champ">CEB
                <select name="cebId" defaultValue=""><option value="">—</option>{cebs.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
              </label>
            </div>
            <div className="form-ligne">
              <label className="champ">Quartier, repère<input name="quartier" placeholder="Ex. : derrière la pharmacie…" /></label>
              <label className="champ">Lieu<select name="lieu" defaultValue="À domicile"><option>À domicile</option><option>À l&apos;hôpital</option><option>Maison de retraite</option></select></label>
            </div>
            <label className="champ">Situation<textarea name="situation" rows={2} placeholder="Âge, maladie, demande (communion, onction…)" /></label>
            <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Ajouter</button>
          </form>
        </section>
      </div>

      <div className="rangee" style={{ justifyContent: "space-between" }}>
        <h2>{anciens ? "Anciens malades" : `Liste des malades (${malades.length})`}</h2>
        <a href={anciens ? "/admin/malades" : "/admin/malades?anciens=1"}>{anciens ? "Voir la liste actuelle" : "Voir les anciens (guéris, décédés…)"}</a>
      </div>
      <div className="grille">
        {malades.map((m) => {
          const d = derniere(m);
          return (
            <section className="carte" key={m.id}>
              <div className="pile">
                <strong>{m.prenoms} {m.nom}</strong>
                <span className="muted petit">{[m.lieu, m.quartier, m.ceb?.nom, m.telephone].filter(Boolean).join(" · ")}</span>
              </div>
              {m.situation && <p className="petit">{m.situation}</p>}
              {m.signalePar && <p className="muted petit">Signalé par {m.signalePar}</p>}
              <p className="petit">
                {d ? <>Dernière visite : <strong>{dateCourte(d.date)}</strong>{d.visiteur ? ` par ${d.visiteur}` : ""}{[d.communion && "communion", d.confession && "confession", d.onction && "onction"].filter(Boolean).length ? ` (${[d.communion && "communion", d.confession && "confession", d.onction && "onction"].filter(Boolean).join(", ")})` : ""}</> : <span className="pill pill-attente">Jamais visité</span>}
              </p>
              {!anciens && (
                <form action={planifierVisite} className="form-ligne">
                  <input type="hidden" name="maladeId" value={m.id} />
                  <label className="champ">Prochaine visite<input type="date" name="date" defaultValue={dateIso(aujourdhui)} required /></label>
                  <label className="champ">Par<input name="visiteur" placeholder="Père …" /></label>
                  <button className="btn btn-petit" type="submit">Planifier</button>
                </form>
              )}
              <form action={changerEtatMalade}>
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="actif" value={anciens ? "1" : "0"} />
                <button className="btn btn-petit btn-second" type="submit">{anciens ? "Remettre dans la liste" : "Retirer de la liste (guéri, décédé…)"}</button>
              </form>
            </section>
          );
        })}
      </div>
    </>
  );
}
