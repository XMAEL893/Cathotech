import Link from "next/link";
import { db, getParametres } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { enregistrerBien, enregistrerCategoriesBiens } from "@/app/actions/inventaire";
import { CLASSE_ETAT, ETATS, LIBELLE_ETAT, listeBiens } from "@/lib/inventaire";
import { dateIso, dateNumerique, fcfa } from "@/lib/format";
import { BoutonImprimer } from "@/components/BoutonImprimer";
import { Message } from "@/components/Message";

export const metadata = { title: "Inventaire des biens" };

type SP = { ok?: string; erreur?: string; q?: string; categorie?: string; etat?: string; emplacement?: string; sortis?: string; modifier?: string };

export default async function Inventaire({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const gestion = aUnRole(await utilisateurCourant(), ROLES_GESTION);
  const [p, biens, emplacements, aModifier, totaux] = await Promise.all([
    getParametres(),
    listeBiens(sp),
    db.bien.findMany({ where: { emplacement: { not: null } }, distinct: ["emplacement"], select: { emplacement: true }, orderBy: { emplacement: "asc" } }),
    sp.modifier ? db.bien.findUnique({ where: { id: sp.modifier } }) : null,
    db.bien.aggregate({ where: { sorti: false }, _sum: { valeur: true, quantite: true }, _count: true }),
  ]);
  const aReparer = await db.bien.count({ where: { sorti: false, etat: { in: ["A_REPARER", "HORS_SERVICE"] } } });
  const valeurListe = biens.reduce((s, b) => s + (b.valeur ?? 0), 0);
  const filtres = new URLSearchParams(Object.entries({ q: sp.q, categorie: sp.categorie, etat: sp.etat, emplacement: sp.emplacement, sortis: sp.sortis }).filter(([, v]) => v) as [string, string][]).toString();
  const categories = [...new Set([...p.categoriesBiens, ...biens.map((b) => b.categorie)])];
  const b = aModifier;

  return (
    <>
      <div className="rangee sans-impression" style={{ justifyContent: "space-between" }}>
        <h1 style={{ margin: 0 }}>Inventaire des biens</h1>
        <div className="rangee">
          <a className="btn btn-second btn-petit" href={`/admin/inventaire/export?${filtres}`}>Télécharger (Excel)</a>
          <BoutonImprimer libelle="Imprimer" />
        </div>
      </div>
      <div className="sans-impression"><Message ok={sp.ok} erreur={sp.erreur} /></div>
      <h1 className="impression-seule">Inventaire des biens · Paroisse {p.nomParoisse}</h1>

      <div className="grille-tuiles sans-impression" style={{ margin: "16px 0" }}>
        <div className="carte tuile"><span className="muted petit">Biens inventoriés</span><span className="valeur">{totaux._count}</span></div>
        <div className="carte tuile"><span className="muted petit">Objets (en comptant les quantités)</span><span className="valeur">{totaux._sum.quantite ?? 0}</span></div>
        <div className="carte tuile"><span className="muted petit">Valeur estimée</span><span className="valeur">{fcfa(totaux._sum.valeur ?? 0)}</span></div>
        <Link href="/admin/inventaire?etat=A_REPARER" className="carte tuile" style={{ textDecoration: "none", color: "inherit" }}><span className="muted petit">À réparer ou hors service</span><span className="valeur">{aReparer}</span></Link>
      </div>

      <form className="sans-impression" method="get" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10, alignItems: "end", marginBottom: 16 }}>
        <label className="champ" style={{ margin: 0 }}>Rechercher<input name="q" defaultValue={sp.q ?? ""} placeholder="Nom, n° de série, remarque" /></label>
        <label className="champ" style={{ margin: 0 }}>Catégorie<select name="categorie" defaultValue={sp.categorie ?? ""}><option value="">Toutes</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="champ" style={{ margin: 0 }}>Emplacement<select name="emplacement" defaultValue={sp.emplacement ?? ""}><option value="">Tous</option>{emplacements.map((e) => <option key={e.emplacement}>{e.emplacement}</option>)}</select></label>
        <label className="champ" style={{ margin: 0 }}>État<select name="etat" defaultValue={sp.etat ?? ""}><option value="">Tous</option>{ETATS.map((e) => <option key={e} value={e}>{LIBELLE_ETAT[e]}</option>)}</select></label>
        <label className="champ" style={{ margin: 0 }}>Liste<select name="sortis" defaultValue={sp.sortis ?? ""}><option value="">Biens présents</option><option value="1">Sortis (vendus, donnés, détruits)</option></select></label>
        <button className="btn btn-second" type="submit">Filtrer</button>
      </form>

      <div className="tableau-boite">
        <table>
          <thead><tr><th>Bien</th><th>Catégorie</th><th style={{ textAlign: "right" }}>Qté</th><th>Emplacement</th><th>État</th><th>Acquis</th><th style={{ textAlign: "right" }}>Valeur</th>{gestion && <th className="sans-impression" />}</tr></thead>
          <tbody>
            {biens.length === 0 && <tr><td colSpan={8} className="muted">Aucun bien {filtres ? "ne correspond à ces filtres" : "dans l'inventaire pour l'instant"}.</td></tr>}
            {biens.map((x) => (
              <tr key={x.id}>
                <td><strong>{x.nom}</strong>{x.numeroSerie && <div className="muted petit">N° {x.numeroSerie}</div>}{x.notes && <div className="muted petit">{x.notes}</div>}</td>
                <td>{x.categorie}</td>
                <td style={{ textAlign: "right" }}>{x.quantite}</td>
                <td>{x.emplacement ?? "—"}</td>
                <td><span className={CLASSE_ETAT[x.etat]}>{LIBELLE_ETAT[x.etat]}</span></td>
                <td className="petit">{[dateNumerique(x.dateAcquisition), x.origine].filter(Boolean).join(" · ") || "—"}</td>
                <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>{x.valeur ? fcfa(x.valeur) : "—"}</td>
                {gestion && <td className="sans-impression"><Link className="btn btn-petit btn-second" href={`/admin/inventaire?modifier=${x.id}${filtres ? `&${filtres}` : ""}#fiche`}>Modifier</Link></td>}
              </tr>
            ))}
            {biens.length > 0 && <tr><td colSpan={6}><strong>{biens.length} bien(s)</strong></td><td style={{ textAlign: "right", whiteSpace: "nowrap" }}><strong>{fcfa(valeurListe)}</strong></td>{gestion && <td className="sans-impression" />}</tr>}
          </tbody>
        </table>
      </div>

      {gestion && (
        <div className="grille sans-impression" style={{ marginTop: 20 }}>
          <section className="carte" id="fiche">
            <h2>{b ? `Modifier « ${b.nom} »` : "Ajouter un bien"}</h2>
            <form action={enregistrerBien} className="formulaire" key={b?.id ?? "nouveau"}>
              {b && <input type="hidden" name="id" value={b.id} />}
              <label className="champ">Nom<input name="nom" defaultValue={b?.nom ?? ""} placeholder="Ex. : Calice doré, chaises en plastique, groupe électrogène" required /></label>
              <div className="form-ligne">
                <label className="champ">Catégorie<select name="categorie" defaultValue={b?.categorie ?? categories[0]}>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
                <label className="champ">Quantité<input name="quantite" inputMode="numeric" defaultValue={b?.quantite ?? 1} /></label>
              </div>
              <div className="form-ligne">
                <label className="champ">Emplacement<input name="emplacement" list="emplacements" defaultValue={b?.emplacement ?? ""} placeholder="Sacristie, presbytère…" /></label>
                <label className="champ">État<select name="etat" defaultValue={b?.etat ?? "BON"}>{ETATS.map((e) => <option key={e} value={e}>{LIBELLE_ETAT[e]}</option>)}</select></label>
              </div>
              <datalist id="emplacements">{["Église", "Sacristie", "Presbytère", "Salle paroissiale", "Magasin", ...emplacements.map((e) => e.emplacement!)].filter((v, i, t) => t.indexOf(v) === i).map((e) => <option key={e} value={e} />)}</datalist>
              <div className="form-ligne">
                <label className="champ">Valeur estimée (F CFA)<input name="valeur" inputMode="numeric" defaultValue={b?.valeur ?? ""} /></label>
                <label className="champ">Date d&apos;acquisition<input type="date" name="dateAcquisition" defaultValue={b?.dateAcquisition ? dateIso(b.dateAcquisition) : ""} /></label>
              </div>
              <div className="form-ligne">
                <label className="champ">Origine<input name="origine" defaultValue={b?.origine ?? ""} placeholder="Achat, don de la famille…" /></label>
                <label className="champ">N° de série<input name="numeroSerie" defaultValue={b?.numeroSerie ?? ""} /></label>
              </div>
              <label className="champ">Remarques<textarea name="notes" rows={2} defaultValue={b?.notes ?? ""} /></label>
              {b && <label className="choix"><span>Sorti de l&apos;inventaire (vendu, donné, détruit)</span><input type="checkbox" name="sorti" defaultChecked={b.sorti} /></label>}
              <div className="rangee">
                <button className="btn" type="submit">{b ? "Enregistrer" : "Ajouter"}</button>
                {b && <Link href="/admin/inventaire" className="btn btn-second">Annuler</Link>}
              </div>
            </form>
          </section>
          <section className="carte">
            <h2>Catégories</h2>
            <form action={enregistrerCategoriesBiens} className="formulaire">
              <label className="champ">Une catégorie par ligne<textarea name="categories" rows={10} defaultValue={p.categoriesBiens.join("\n")} /></label>
              <button className="btn btn-second" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer</button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
