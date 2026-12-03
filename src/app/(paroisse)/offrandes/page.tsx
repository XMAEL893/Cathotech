import Link from "next/link";
import { db, getParametres } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { creerContribution, reprendrePaiementContribution } from "@/app/actions/offrandes";
import { dateCourte, fcfa, LIBELLE_CONTRIBUTION, MOIS } from "@/lib/format";

export const metadata = { title: "Dîme et denier du culte" };
export const dynamic = "force-dynamic";

export default async function Offrandes({ searchParams }: { searchParams: Promise<{ erreur?: string; type?: string }> }) {
  const u = await exigerConnexion("/offrandes");
  const sp = await searchParams;
  const annee = new Date().getFullYear();
  const [p, historique] = await Promise.all([
    getParametres(),
    db.contribution.findMany({ where: { utilisateurId: u.id, statut: { not: "ANNULEE" } }, orderBy: { creeLe: "desc" }, take: 50 }),
  ]);
  const payees = historique.filter((c) => c.statut === "PAYEE" && c.annee === annee);
  const total = (t: string) => payees.filter((c) => c.type === t).reduce((s, c) => s + c.montant, 0);
  const denierPaye = total("DENIER_DU_CULTE");
  const typeDefaut = sp.type === "denier" ? "DENIER_DU_CULTE" : sp.type === "don" ? "DON" : "DIME";

  return (
    <main className="page page-etroite">
      <h1>Dîme et denier du culte</h1>
      <p className="muted">Votre contribution fait vivre la paroisse : entretien de l&apos;église, prêtres, œuvres. Paiement par Mobile Money, reçu immédiat.</p>
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}

      <section className="carte">
        <h2>Mes contributions en {annee}</h2>
        <div className="ligne"><span className="muted">Dîme</span><strong>{fcfa(total("DIME"))}</strong></div>
        <div className="ligne">
          <span className="muted">Denier du culte</span>
          <strong>
            {fcfa(denierPaye)}
            {p.montantDenier > 0 && <span className="muted petit" style={{ fontWeight: 400 }}> / {fcfa(p.montantDenier)} conseillé</span>}
          </strong>
        </div>
        <div className="ligne"><span className="muted">Dons</span><strong>{fcfa(total("DON"))}</strong></div>
      </section>

      <form action={creerContribution} className="formulaire carte">
        <h2>Faire une contribution</h2>
        <fieldset>
          <legend>Type</legend>
          {(["DIME", "DENIER_DU_CULTE", "DON"] as const).map((t) => (
            <label className="choix" key={t}>
              <input type="radio" name="type" value={t} defaultChecked={t === typeDefaut} required />
              <span>{LIBELLE_CONTRIBUTION[t]}</span>
              <span className="muted petit">{t === "DIME" ? "chaque mois" : t === "DENIER_DU_CULTE" ? "une fois par an" : "libre"}</span>
            </label>
          ))}
        </fieldset>
        <label className="champ">Montant (F CFA)
          <input name="montant" inputMode="numeric" placeholder="Ex. : 5000" defaultValue={typeDefaut === "DENIER_DU_CULTE" && p.montantDenier > 0 ? Math.max(p.montantDenier - denierPaye, 0) || "" : ""} required />
        </label>
        <div className="form-ligne">
          <label className="champ">Année
            <select name="annee" defaultValue={annee}>
              {[annee - 1, annee, annee + 1].map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label className="champ">Mois (pour la dîme)
            <select name="periode" defaultValue={MOIS[new Date().getMonth()]}>
              <option value="">—</option>
              {MOIS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
        </div>
        <label className="champ">Au nom de
          <input name="nomDonateur" defaultValue={`${u.prenoms} ${u.nom}`} />
        </label>
        <button className="btn" type="submit">Continuer vers le paiement</button>
      </form>

      <section className="carte">
        <h2>Historique et reçus</h2>
        {historique.length === 0 && <p className="muted">Aucune contribution pour l&apos;instant.</p>}
        {historique.map((c) => (
          <div className="ligne" key={c.id}>
            <div className="pile">
              <span style={{ fontWeight: 500 }}>{LIBELLE_CONTRIBUTION[c.type]}{c.periode && c.type === "DIME" ? ` · ${c.periode}` : ""} {c.annee}</span>
              <span className="muted petit">{fcfa(c.montant)} · {dateCourte(c.creeLe)}</span>
            </div>
            {c.statut === "PAYEE" ? (
              <Link className="btn btn-petit btn-second" href={`/offrandes/recu/${c.id}`}>Reçu</Link>
            ) : (
              <form action={reprendrePaiementContribution}>
                <input type="hidden" name="id" value={c.id} />
                <button className="btn btn-petit" type="submit">Payer</button>
              </form>
            )}
          </div>
        ))}
      </section>
    </main>
  );
}
