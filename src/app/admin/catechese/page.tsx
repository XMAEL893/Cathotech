import Link from "next/link";
import { db } from "@/lib/db";
import { enregistrerGroupe, preparerAnneeSuivante } from "@/app/actions/catechese";
import { ANNEES_CATE, anneePastorale, anneeSuivante, APPEL_ACTIF, NIVEAUX, numeroAnnee } from "@/lib/catechese";
import { sacrementParType } from "@/lib/format";
import { Message } from "@/components/Message";
import { ChoixPeriode } from "@/components/ChoixPeriode";

export const metadata = { title: "Catéchèse" };

export default async function Catechese({ searchParams }: { searchParams: Promise<{ annee?: string; ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const annee = sp.annee ?? anneePastorale();
  const [groupes, annees] = await Promise.all([
    db.groupeCatechese.findMany({
      where: { anneePastorale: annee },
      include: { inscriptions: { select: { statut: true, decision: true, suiteCreee: true } }, _count: { select: { seances: true } } },
      orderBy: [{ actif: "desc" }, { niveau: "asc" }, { nom: "asc" }],
    }),
    db.groupeCatechese.findMany({ distinct: ["anneePastorale"], select: { anneePastorale: true }, orderBy: { anneePastorale: "desc" } }),
  ]);
  const listeAnnees = Array.from(new Set([anneePastorale(), ...annees.map((a) => a.anneePastorale)])).sort().reverse();
  const total = groupes.reduce((s, g) => s + g.inscriptions.filter((i) => i.statut !== "ABANDON").length, 0);
  // Effectifs par année de catéchèse (1re à 5e), les autres groupes à part.
  const effectif = (n: number | null) =>
    groupes.filter((g) => numeroAnnee(g.niveau) === n).reduce((s, g) => s + g.inscriptions.filter((i) => i.statut !== "ABANDON").length, 0);
  const tous = groupes.flatMap((g) => g.inscriptions.filter((i) => i.statut !== "ABANDON"));
  const aReinscrire = tous.filter((i) => i.decision && !i.suiteCreee).length;
  const passent = tous.filter((i) => i.decision === "PASSE").length;
  const redoublent = tous.filter((i) => i.decision === "REDOUBLE").length;
  const sansDecision = tous.filter((i) => !i.decision).length;

  return (
    <>
      <h1>Catéchèse · {annee}</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <div className="rangee">
      <ChoixPeriode mode="pastorale" valeur={annee} motif="/admin/catechese?annee={p}" libelle={`Année pastorale ${annee}`} />
      <nav className="onglets" aria-label="Année pastorale">
        {listeAnnees.map((a) => <Link key={a} href={`/admin/catechese?annee=${a}`} aria-current={a === annee ? "page" : undefined}>{a}</Link>)}
      </nav>
      </div>
      <div className="rangee">
        <Link className="btn btn-petit" href={`/admin/catechese/liste?annee=${annee}`}>Liste de tous les catéchumènes</Link>
        <Link className="btn btn-second btn-petit" href={`/admin/catechese/catechistes?annee=${annee}`}>Catéchistes</Link>
      </div>
      <p className="muted">{groupes.length} groupe(s), {total} inscrit(s). Les parents peuvent inscrire leurs enfants depuis l&apos;application (menu Catéchèse).</p>
      <div className="grille-tuiles">
        {ANNEES_CATE.map((niveau, k) => (
          <div className="carte tuile" key={niveau}><span className="muted petit">{niveau}</span><span className="valeur">{effectif(k + 1)}</span></div>
        ))}
        {effectif(null) > 0 && <div className="carte tuile"><span className="muted petit">Autres groupes</span><span className="valeur">{effectif(null)}</span></div>}
      </div>
      {tous.length > 0 && (
        <section className="carte" style={{ maxWidth: 820 }}>
          <h2>Fin d&apos;année et réinscription en {anneeSuivante(annee)}</h2>
          <p>
            <span className="pill pill-ok">{passent} passe(nt)</span> <span className="pill pill-attente">{redoublent} redouble(nt)</span>{" "}
            <span className="pill pill-neutre">{sansDecision} sans décision</span>
          </p>
          <p className="muted petit">
            Les catéchistes (ou vous) indiquent dans chaque groupe qui passe en classe supérieure et qui redouble. Ensuite, ce bouton inscrit automatiquement
            chaque enfant en {anneeSuivante(annee)} : l&apos;année au-dessus s&apos;il passe, la même année s&apos;il redouble. Ceux qui finissent la 5e année terminent le parcours.
            Les enfants sans décision ne sont pas réinscrits ; vous pourrez relancer le bouton plus tard pour eux.
          </p>
          <form action={preparerAnneeSuivante}>
            <input type="hidden" name="annee" value={annee} />
            <button className="btn" type="submit" disabled={aReinscrire === 0}>Réinscrire {aReinscrire} enfant(s) pour {anneeSuivante(annee)}</button>
          </form>
        </section>
      )}
      <div className="grille">
        {groupes.map((g) => {
          const actifs = g.inscriptions.filter((i) => i.statut !== "ABANDON").length;
          const admis = g.inscriptions.filter((i) => i.statut === "ADMIS").length;
          return (
            <Link key={g.id} href={`/admin/catechese/${g.id}`} className="carte" style={{ textDecoration: "none", color: "inherit", opacity: g.actif ? 1 : 0.6 }}>
              <span className="muted petit">{g.niveau}{g.sacrementVise ? ` · vers ${sacrementParType(g.sacrementVise).libelle.toLowerCase()}` : ""}</span>
              <strong style={{ fontSize: 17 }}>{g.nom}</strong>
              <span className="petit">{[g.horaire, g.lieu].filter(Boolean).join(" · ")}</span>
              <span className="petit muted">{g.catechistes ? `Catéchiste(s) : ${g.catechistes}` : "Catéchiste à nommer"}</span>
              <div className="rangee petit">
                <span className="pill pill-neutre">{actifs} inscrit(s)</span>
                {APPEL_ACTIF && <span className="pill pill-neutre">{g._count.seances} séance(s)</span>}
                {admis > 0 && <span className="pill pill-ok">{admis} admis</span>}
              </div>
            </Link>
          );
        })}
      </div>
      <section className="carte" style={{ maxWidth: 820 }}>
        <h2>Créer un groupe</h2>
        <form action={enregistrerGroupe} className="formulaire">
          <input type="hidden" name="anneePastorale" value={annee} />
          <div className="form-ligne">
            <label className="champ">Nom du groupe<input name="nom" placeholder="Ex. : Groupe Saint-Tarcisius" required /></label>
            <label className="champ">Niveau
              <select name="niveau">{NIVEAUX.map((n) => <option key={n}>{n}</option>)}</select>
            </label>
            <label className="champ">Prépare au sacrement
              <select name="sacrementVise" defaultValue="">
                <option value="">Aucun</option>
                <option value="BAPTEME">Baptême</option>
                <option value="PREMIERE_COMMUNION">Première communion</option>
                <option value="CONFIRMATION">Confirmation</option>
                <option value="MARIAGE">Mariage</option>
              </select>
            </label>
          </div>
          <div className="form-ligne">
            <label className="champ">Catéchiste(s)<input name="catechistes" /></label>
            <label className="champ">Jour et heure<input name="horaire" placeholder="Samedi 15h00" /></label>
            <label className="champ">Lieu<input name="lieu" placeholder="Salle paroissiale" /></label>
          </div>
          <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Créer le groupe</button>
        </form>
      </section>
    </>
  );
}
