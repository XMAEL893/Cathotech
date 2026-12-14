import Link from "next/link";
import { getParametres } from "@/lib/db";
import { bilanPeriode, bornesMois, soldeAu, type LigneBilan } from "@/lib/compta";
import { dateLongue, fcfa, MOIS } from "@/lib/format";
import { BoutonImprimer } from "@/components/BoutonImprimer";
import { ChoixPeriode } from "@/components/ChoixPeriode";

export const metadata = { title: "Rapport financier mensuel" };

const droite = { textAlign: "right" as const };

function Tableau({ titre, lignes, total }: { titre: string; lignes: LigneBilan[]; total: number }) {
  return (
    <>
      <h3 style={{ margin: "20px 0 8px" }}>{titre}</h3>
      <table>
        <thead><tr><th>Rubrique</th><th style={droite}>Montant (F CFA)</th></tr></thead>
        <tbody>
          {lignes.filter((l) => l.montant > 0 || l.rubrique.actif).map((l) => (
            <tr key={l.rubrique.id}><td>{l.rubrique.nom}</td><td style={droite}>{l.montant ? fcfa(l.montant) : "—"}</td></tr>
          ))}
          <tr><td><strong>Total</strong></td><td style={droite}><strong>{fcfa(total)}</strong></td></tr>
        </tbody>
      </table>
    </>
  );
}

export default async function Rapport({ searchParams }: { searchParams: Promise<{ annee?: string; mois?: string }> }) {
  const sp = await searchParams;
  const maintenant = new Date();
  const annee = Number(sp.annee) || maintenant.getUTCFullYear();
  const mois = Math.min(12, Math.max(1, Number(sp.mois) || maintenant.getUTCMonth() + 1));
  const { debut, fin } = bornesMois(annee, mois);
  const [p, b, ouverture] = await Promise.all([getParametres(), bilanPeriode(debut, fin), soldeAu(debut)]);
  const cloture = ouverture + b.solde;
  const periode = `${MOIS[mois - 1]} ${annee}`;

  return (
    <>
      <div className="rangee sans-impression" style={{ justifyContent: "space-between" }}>
        <Link className="btn btn-second btn-petit" href={`/admin/comptabilite?annee=${annee}&mois=${mois}`}>← Retour à la comptabilité</Link>
        <ChoixPeriode mode="mois" valeur={`${annee}-${String(mois).padStart(2, "0")}`} motif="/admin/comptabilite/rapport?annee={a}&mois={m}" />
        <BoutonImprimer libelle="Imprimer ou enregistrer en PDF" />
      </div>
      <article className="carte extrait" style={{ maxWidth: 820 }}>
        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <div className="muted">{p.nomDiocese}</div>
          <div><strong>Paroisse {p.nomParoisse}</strong></div>
          <h1 style={{ margin: "12px 0 4px" }}>Rapport financier · {periode}</h1>
          <div className="muted petit">Du 1er au {new Date(fin.getTime() - 864e5).getUTCDate()} {MOIS[mois - 1].toLowerCase()} {annee}</div>
        </div>

        <h3 style={{ margin: "20px 0 8px" }}>1. Situation de la caisse</h3>
        <table>
          <tbody>
            <tr><td>Solde au début du mois</td><td style={droite}>{fcfa(ouverture)}</td></tr>
            <tr><td>Total des recettes</td><td style={droite}>+ {fcfa(b.totalRecettes)}</td></tr>
            <tr><td>Total des dépenses</td><td style={droite}>− {fcfa(b.totalDepenses)}</td></tr>
            <tr><td><strong>Solde à la fin du mois</strong></td><td style={droite}><strong>{fcfa(cloture)}</strong></td></tr>
            {b.mobileMoney > 0 && <tr><td className="muted">dont reçu par Mobile Money</td><td style={droite} className="muted">{fcfa(b.mobileMoney)}</td></tr>}
          </tbody>
        </table>

        <Tableau titre="2. Recettes" lignes={b.recettes} total={b.totalRecettes} />
        <Tableau titre="3. Dépenses" lignes={b.depenses} total={b.totalDepenses} />

        <h3 style={{ margin: "20px 0 8px" }}>4. Part revenant au diocèse</h3>
        {b.partDiocese.length === 0 ? (
          <p className="muted">Aucune rubrique n&apos;est soumise à reversement ce mois-ci.</p>
        ) : (
          <table>
            <thead><tr><th>Rubrique</th><th style={droite}>Recette</th><th style={droite}>Taux</th><th style={droite}>Part due</th></tr></thead>
            <tbody>
              {b.partDiocese.map((l) => (
                <tr key={l.rubrique.id}><td>{l.rubrique.nom}</td><td style={droite}>{fcfa(l.montant)}</td><td style={droite}>{l.rubrique.partDiocese} %</td><td style={droite}>{fcfa(l.du)}</td></tr>
              ))}
              <tr><td colSpan={3}><strong>Total dû au diocèse</strong></td><td style={droite}><strong>{fcfa(b.totalDu)}</strong></td></tr>
              <tr><td colSpan={3}>Déjà reversé ce mois-ci</td><td style={droite}>{fcfa(b.dejaReverse)}</td></tr>
              <tr><td colSpan={3}><strong>Reste à reverser</strong></td><td style={droite}><strong>{fcfa(Math.max(0, b.totalDu - b.dejaReverse))}</strong></td></tr>
            </tbody>
          </table>
        )}

        <h3 style={{ margin: "20px 0 8px" }}>5. Observations</h3>
        <div style={{ borderBottom: "1px solid var(--ligne)", height: 28 }} />
        <div style={{ borderBottom: "1px solid var(--ligne)", height: 28 }} />
        <div style={{ borderBottom: "1px solid var(--ligne)", height: 28 }} />

        <p className="petit muted" style={{ marginTop: 20 }}>Établi le {dateLongue(new Date())}.</p>
        <div className="rangee" style={{ justifyContent: "space-between", marginTop: 16, alignItems: "flex-start" }}>
          <div style={{ minHeight: 90 }}><strong>Le trésorier</strong><br /><span className="muted petit">(conseil pour les affaires économiques)</span></div>
          <div style={{ minHeight: 90, textAlign: "right" }}><strong>Le curé</strong><br /><span className="muted petit">Signature et cachet</span></div>
        </div>
      </article>
    </>
  );
}
