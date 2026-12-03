import Link from "next/link";
import { db } from "@/lib/db";
import { enregistrerGroupe } from "@/app/actions/catechese";
import { anneePastorale, NIVEAUX } from "@/lib/catechese";
import { sacrementParType } from "@/lib/format";
import { Message } from "@/components/Message";

export const metadata = { title: "Catéchèse" };

export default async function Catechese({ searchParams }: { searchParams: Promise<{ annee?: string; ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const annee = sp.annee ?? anneePastorale();
  const [groupes, annees] = await Promise.all([
    db.groupeCatechese.findMany({
      where: { anneePastorale: annee },
      include: { inscriptions: { select: { statut: true } }, _count: { select: { seances: true } } },
      orderBy: [{ actif: "desc" }, { niveau: "asc" }, { nom: "asc" }],
    }),
    db.groupeCatechese.findMany({ distinct: ["anneePastorale"], select: { anneePastorale: true }, orderBy: { anneePastorale: "desc" } }),
  ]);
  const listeAnnees = Array.from(new Set([anneePastorale(), ...annees.map((a) => a.anneePastorale)]));
  const total = groupes.reduce((s, g) => s + g.inscriptions.filter((i) => i.statut !== "ABANDON").length, 0);

  return (
    <>
      <h1>Catéchèse · {annee}</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <nav className="onglets" aria-label="Année pastorale">
        {listeAnnees.map((a) => <Link key={a} href={`/admin/catechese?annee=${a}`} aria-current={a === annee ? "page" : undefined}>{a}</Link>)}
      </nav>
      <p className="muted">{groupes.length} groupe(s), {total} inscrit(s). Les parents peuvent inscrire leurs enfants depuis l&apos;application (menu Catéchèse).</p>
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
                <span className="pill pill-neutre">{g._count.seances} séance(s)</span>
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
