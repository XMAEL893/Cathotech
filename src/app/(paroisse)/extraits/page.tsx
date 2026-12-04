import Link from "next/link";
import { db, getParametres } from "@/lib/db";
import { utilisateurCourant } from "@/lib/auth";
import { annulerMonExtrait, demanderExtrait, reprendrePaiementExtrait } from "@/app/actions/extraits";
import { CLASSE_STATUT_EXTRAIT, dateCourte, fcfa, LIBELLE_STATUT_EXTRAIT, SACREMENTS, sacrementParType } from "@/lib/format";

export const metadata = { title: "Demander un extrait d'acte" };
export const dynamic = "force-dynamic";

export default async function Extraits({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const u = await utilisateurCourant();
  const [p, mes] = await Promise.all([
    getParametres(),
    u ? db.demandeExtrait.findMany({ where: { utilisateurId: u.id, statut: { not: "ANNULE" } }, orderBy: { creeLe: "desc" }, take: 20 }) : [],
  ]);
  return (
    <main className="page page-etroite">
      <h1>Extrait d&apos;acte</h1>
      <p className="muted">
        Demandez un extrait de baptême, de confirmation, de mariage… pour un dossier de mariage, une inscription ou une autre paroisse.
        {p.tarifExtrait > 0 ? <> Prix : <strong>{fcfa(p.tarifExtrait)}</strong> par copie, payable par Mobile Money.</> : " Le service est gratuit."}{" "}
        Vous êtes prévenu quand l&apos;extrait est prêt, puis vous le retirez au secrétariat.
      </p>
      {sp.ok && <p className="alerte alerte-ok" role="status">{sp.ok}</p>}
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}

      {mes.length > 0 && (
        <section className="carte">
          <h2>Mes demandes</h2>
          {mes.map((e) => (
            <div className="ligne" key={e.id}>
              <div className="pile">
                <strong>{sacrementParType(e.type).libelle} · {e.prenoms} {e.nom}</strong>
                <span className="muted petit">Réf. {e.reference} · {dateCourte(e.creeLe)}{e.copies > 1 ? ` · ${e.copies} copies` : ""}{e.montant ? ` · ${fcfa(e.montant)}` : ""}</span>
                {e.statut === "PRET" && <span className="petit">À retirer au secrétariat aux heures d&apos;ouverture.</span>}
                {e.note && <span className="petit">Secrétariat : {e.note}</span>}
              </div>
              <div className="pile" style={{ alignItems: "flex-end", gap: 6 }}>
                <span className={CLASSE_STATUT_EXTRAIT[e.statut]}>{LIBELLE_STATUT_EXTRAIT[e.statut]}</span>
                {e.statut === "EN_ATTENTE_PAIEMENT" && (
                  <div className="rangee" style={{ gap: 6 }}>
                    <form action={reprendrePaiementExtrait}><input type="hidden" name="id" value={e.id} /><button className="btn btn-petit btn-or" type="submit" style={{ whiteSpace: "nowrap" }}>Payer {fcfa(e.montant)}</button></form>
                    <form action={annulerMonExtrait}><input type="hidden" name="id" value={e.id} /><button className="btn btn-petit btn-danger" type="submit">Annuler</button></form>
                  </div>
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {u ? (
        <section className="carte">
          <h2>Nouvelle demande</h2>
          <form action={demanderExtrait} className="formulaire">
            <label className="champ">Extrait de
              <select name="type" defaultValue="BAPTEME" required>{SACREMENTS.map((s) => <option key={s.type} value={s.type}>{s.libelle}</option>)}</select>
            </label>
            <p className="muted petit" style={{ margin: 0 }}>Personne concernée (pour un mariage : l&apos;époux ou l&apos;épouse).</p>
            <div className="grille-2">
              <label className="champ">Nom<input name="nom" required autoComplete="off" /></label>
              <label className="champ">Prénoms<input name="prenoms" required autoComplete="off" /></label>
            </div>
            <div className="grille-2">
              <label className="champ">Date de naissance<input type="date" name="dateNaissance" /></label>
              <label className="champ">Date ou année du sacrement<input name="dateSacrement" placeholder="ex. 12/04/1998 ou vers 1998" /></label>
            </div>
            <div className="grille-2">
              <label className="champ">Nom du père<input name="pere" /></label>
              <label className="champ">Nom de la mère<input name="mere" /></label>
            </div>
            <label className="champ">Paroisse ou église du sacrement<input name="lieuSacrement" placeholder={p.nomParoisse} /></label>
            <div className="grille-2">
              <label className="champ">Pour quoi faire ?<input name="motif" placeholder="ex. dossier de mariage" /></label>
              <label className="champ">Nombre de copies<input type="number" name="copies" min={1} max={10} defaultValue={1} /></label>
            </div>
            <p className="muted petit" style={{ margin: 0 }}>Plus vous donnez d&apos;informations, plus vite le secrétariat retrouve l&apos;acte dans le registre.</p>
            <button className="btn" type="submit">{p.tarifExtrait > 0 ? "Continuer vers le paiement" : "Envoyer la demande"}</button>
          </form>
        </section>
      ) : (
        <section className="carte pile">
          <p style={{ margin: 0 }}>Connectez-vous pour faire une demande et suivre son avancement.</p>
          <Link href="/connexion?retour=/extraits" className="btn" style={{ alignSelf: "flex-start" }}>Se connecter</Link>
        </section>
      )}
    </main>
  );
}
