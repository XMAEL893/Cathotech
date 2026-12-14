import Link from "next/link";
import type { Prisma, TypeContribution } from "@prisma/client";
import { db } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { annulerContribution, saisirContribution } from "@/app/actions/offrandes";
import { dateCourte, fcfa, LIBELLE_CONTRIBUTION, LIBELLE_PAIEMENT, MOIS } from "@/lib/format";
import { Message } from "@/components/Message";
import { ChoixPeriode } from "@/components/ChoixPeriode";

export const metadata = { title: "Dîme et denier du culte" };

const TYPES: TypeContribution[] = ["DIME", "DENIER_DU_CULTE", "DON"];

export default async function Contributions({ searchParams }: { searchParams: Promise<{ annee?: string; type?: string; ceb?: string; q?: string; ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const anneeCourante = new Date().getFullYear();
  const annee = Number(sp.annee) || anneeCourante;
  const type = TYPES.includes(sp.type as TypeContribution) ? (sp.type as TypeContribution) : undefined;
  const q = (sp.q ?? "").trim();
  const u = await utilisateurCourant();
  const gestion = aUnRole(u, ROLES_GESTION);

  const base: Prisma.ContributionWhereInput = { annee, statut: "PAYEE", ...(sp.ceb ? { cebId: sp.ceb } : {}) };
  const [totaux, liste, cebs, parCeb] = await Promise.all([
    db.contribution.groupBy({ by: ["type"], where: base, _sum: { montant: true }, _count: true }),
    db.contribution.findMany({
      where: { ...base, ...(type ? { type } : {}), ...(q ? { nomDonateur: { contains: q, mode: "insensitive" } } : {}) },
      orderBy: { payeeLe: "desc" },
      take: 300,
    }),
    db.ceb.findMany({ orderBy: { nom: "asc" } }),
    db.contribution.groupBy({ by: ["cebId"], where: { annee, statut: "PAYEE" }, _sum: { montant: true } }),
  ]);
  const t = (k: TypeContribution) => totaux.find((x) => x.type === k);
  const general = totaux.reduce((s, x) => s + (x._sum.montant ?? 0), 0);
  const lien = (extra: Record<string, string | undefined>) =>
    "/admin/contributions?" + new URLSearchParams(Object.entries({ annee: String(annee), type, ceb: sp.ceb, q, ...extra }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <h1>Dîme et denier du culte · {annee}</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <div className="rangee">
        <Link className="btn btn-second btn-petit" href={lien({ annee: String(annee - 1) })}>← {annee - 1}</Link>
        <ChoixPeriode mode="annee" valeur={String(annee)} motif={lien({ annee: "ANNEE" }).replace("ANNEE", "{a}")} anneeMax={anneeCourante + 1} />
        {annee < anneeCourante + 1 && <Link className="btn btn-second btn-petit" href={lien({ annee: String(annee + 1) })}>{annee + 1} →</Link>}
      </div>
      <div className="grille-tuiles">
        {TYPES.map((k) => (
          <div className="carte tuile" key={k}>
            <span className="muted petit">{LIBELLE_CONTRIBUTION[k]} ({t(k)?._count ?? 0})</span>
            <span className="valeur">{fcfa(t(k)?._sum.montant ?? 0)}</span>
          </div>
        ))}
        <div className="carte tuile"><span className="muted petit">Total {annee}</span><span className="valeur">{fcfa(general)}</span></div>
      </div>

      <div className="grille">
        {gestion && (
          <section className="carte">
            <h2>Enregistrer une contribution reçue au bureau</h2>
            <form action={saisirContribution} className="formulaire">
              <input type="hidden" name="annee" value={annee} />
              <div className="form-ligne">
                <label className="champ">Type
                  <select name="type">{TYPES.map((k) => <option key={k} value={k}>{LIBELLE_CONTRIBUTION[k]}</option>)}</select>
                </label>
                <label className="champ">Montant (F CFA)<input name="montant" inputMode="numeric" required /></label>
              </div>
              <label className="champ">Au nom de<input name="nomDonateur" required /></label>
              <div className="form-ligne">
                <label className="champ">Téléphone (facultatif)<input name="telephone" type="tel" placeholder="Pour l'ajouter à son historique" /></label>
                <label className="champ">CEB
                  <select name="cebId" defaultValue=""><option value="">—</option>{cebs.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
                </label>
              </div>
              <div className="form-ligne">
                <label className="champ">Mois (dîme)
                  <select name="periode" defaultValue={MOIS[new Date().getMonth()]}><option value="">—</option>{MOIS.map((m) => <option key={m}>{m}</option>)}</select>
                </label>
                <label className="champ">Payé par
                  <select name="mode" defaultValue="ESPECES">{Object.entries(LIBELLE_PAIEMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                </label>
              </div>
              <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer et imprimer le reçu</button>
            </form>
          </section>
        )}
        <section className="carte">
          <h2>Par CEB en {annee}</h2>
          {parCeb.length === 0 && <p className="muted">Aucune contribution.</p>}
          {parCeb
            .sort((a, b) => (b._sum.montant ?? 0) - (a._sum.montant ?? 0))
            .map((x) => (
              <div className="ligne" key={x.cebId ?? "aucune"}>
                <span>{cebs.find((c) => c.id === x.cebId)?.nom ?? "Sans CEB"}</span>
                <strong>{fcfa(x._sum.montant ?? 0)}</strong>
              </div>
            ))}
        </section>
      </div>

      <form className="form-ligne" style={{ maxWidth: 820 }}>
        <input type="hidden" name="annee" value={annee} />
        <label className="champ">Rechercher un nom<input name="q" defaultValue={q} /></label>
        <label className="champ">Type
          <select name="type" defaultValue={type ?? ""}><option value="">Tous</option>{TYPES.map((k) => <option key={k} value={k}>{LIBELLE_CONTRIBUTION[k]}</option>)}</select>
        </label>
        <label className="champ">CEB
          <select name="ceb" defaultValue={sp.ceb ?? ""}><option value="">Toutes</option>{cebs.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
        </label>
        <button className="btn btn-second" type="submit">Filtrer</button>
      </form>
      <div className="tableau-boite">
        <table style={{ minWidth: 760 }}>
          <thead><tr><th>Reçu</th><th>Date</th><th>Nom</th><th>Type</th><th>Montant</th><th>Payé par</th>{aUnRole(u, ["ADMIN"]) && <th></th>}</tr></thead>
          <tbody>
            {liste.length === 0 && <tr><td colSpan={7} className="muted">Aucune contribution.</td></tr>}
            {liste.map((c) => (
              <tr key={c.id}>
                <td style={{ whiteSpace: "nowrap" }}><Link href={`/offrandes/recu/${c.id}`}>{c.numeroRecu}</Link></td>
                <td style={{ whiteSpace: "nowrap" }}>{dateCourte(c.payeeLe ?? c.creeLe)}</td>
                <td style={{ fontWeight: 500 }}>{c.nomDonateur}</td>
                <td>{LIBELLE_CONTRIBUTION[c.type]}{c.periode && c.type === "DIME" ? ` · ${c.periode}` : ""}</td>
                <td style={{ whiteSpace: "nowrap" }}>{fcfa(c.montant)}</td>
                <td>{c.modePaiement ? LIBELLE_PAIEMENT[c.modePaiement] : "—"}</td>
                {aUnRole(u, ["ADMIN"]) && (
                  <td>
                    <form action={annulerContribution}><input type="hidden" name="id" value={c.id} /><button className="btn btn-petit btn-danger" type="submit">Annuler</button></form>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
