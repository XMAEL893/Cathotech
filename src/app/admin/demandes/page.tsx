import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { changerStatutDemande, saisirDemandeEspeces } from "@/app/actions/admin";
import { classeStatut, dateCourte, dateIso, fcfa, jourUtc, LIBELLE_PAIEMENT, LIBELLE_STATUT } from "@/lib/format";
import { Message } from "@/components/Message";
import { NATURES } from "@/lib/intentions";

const VUES: Record<string, { titre: string; where: () => Prisma.DemandeMesseWhereInput }> = {
  "a-valider": { titre: "À valider", where: () => ({ statut: "PAYEE" }) },
  "du-jour": { titre: "Intentions du jour", where: () => ({ dateSouhaitee: jourUtc(), statut: { in: ["PAYEE", "VALIDEE", "CELEBREE"] } }) },
  validees: { titre: "Validées à venir", where: () => ({ statut: "VALIDEE", dateSouhaitee: { gte: jourUtc() } }) },
  toutes: { titre: "Toutes", where: () => ({}) },
};

export default async function Demandes({ searchParams }: { searchParams: Promise<{ vue?: string; ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const vue = VUES[sp.vue ?? ""] ? sp.vue! : "a-valider";
  const u = await utilisateurCourant();
  const gestion = aUnRole(u, ROLES_GESTION);
  const [demandes, types] = await Promise.all([
    db.demandeMesse.findMany({ where: VUES[vue].where(), include: { type: true }, orderBy: [{ dateSouhaitee: "asc" }, { creeLe: "asc" }], take: 200 }),
    db.typeOffrande.findMany({ where: { actif: true }, orderBy: { ordre: "asc" } }),
  ]);
  const chemin = `/admin/demandes?vue=${vue}`;

  return (
    <>
      <div className="rangee" style={{ justifyContent: "space-between" }}>
        <h1 style={{ margin: 0 }}>Demandes de messe</h1>
        <Link className="btn btn-petit" href="/admin/demandes/ambon">Imprimer les intentions pour l&apos;ambon</Link>
      </div>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <nav className="onglets" aria-label="Filtrer les demandes">
        {Object.entries(VUES).map(([k, v]) => (
          <Link key={k} href={`/admin/demandes?vue=${k}`} aria-current={k === vue ? "page" : undefined}>{v.titre}</Link>
        ))}
      </nav>
      {vue === "du-jour" && <p className="muted">Intentions à lire aux messes d&apos;aujourd&apos;hui.</p>}
      <div className="tableau-boite">
        <table style={{ minWidth: 820 }}>
          <thead><tr><th>Intention</th><th>Demandée par</th><th>Type</th><th>Date</th><th>Paiement</th><th>Statut</th>{gestion && <th>Action</th>}</tr></thead>
          <tbody>
            {demandes.length === 0 && <tr><td colSpan={7} className="muted">Aucune demande.</td></tr>}
            {demandes.map((d) => (
              <tr key={d.id}>
                <td style={{ fontWeight: 500 }}>{d.intention}</td>
                <td>{d.demandeur}</td>
                <td>{d.type.nom}</td>
                <td style={{ whiteSpace: "nowrap" }}>{dateCourte(d.dateSouhaitee)}{d.heure ? ` · ${d.heure}` : ""}</td>
                <td style={{ whiteSpace: "nowrap" }}>{fcfa(d.montant)}{d.modePaiement ? ` · ${LIBELLE_PAIEMENT[d.modePaiement]}` : ""}</td>
                <td><span className={classeStatut(d.statut)}>{LIBELLE_STATUT[d.statut]}</span></td>
                {gestion && (
                  <td>
                    <div className="rangee" style={{ gap: 6, flexWrap: "nowrap" }}>
                      {d.statut === "PAYEE" && <ActionBouton id={d.id} action="valider" chemin={chemin} libelle="Valider" />}
                      {d.statut === "VALIDEE" && <ActionBouton id={d.id} action="celebrer" chemin={chemin} libelle="Célébrée" second />}
                      {["PAYEE", "VALIDEE", "EN_ATTENTE_PAIEMENT"].includes(d.statut) && <ActionBouton id={d.id} action="annuler" chemin={chemin} libelle="Annuler" danger />}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {gestion && (
        <section className="carte" style={{ maxWidth: 720 }}>
          <h2>Saisir une demande payée en espèces au bureau</h2>
          <form action={saisirDemandeEspeces} className="formulaire">
            <div className="form-ligne">
              <label className="champ">Type
                <select name="typeId" required>{types.map((t) => <option key={t.id} value={t.id}>{t.nom} · {fcfa(t.montant)}</option>)}</select>
              </label>
              <label className="champ">Date<input type="date" name="date" defaultValue={dateIso(jourUtc())} required /></label>
              <label className="champ">Messe de<input name="heure" placeholder="9h30" /></label>
            </div>
            <label className="champ">La messe est demandée
              <select name="nature" defaultValue="" required>
                <option value="" disabled>Choisir…</option>
                {NATURES.map((n) => <option key={n.nature} value={n.nature}>{n.choix}</option>)}
              </select>
            </label>
            <label className="champ">Intention<input name="intention" required /></label>
            <label className="champ">Demandée par<input name="demandeur" required /></label>
            <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer</button>
          </form>
        </section>
      )}
    </>
  );
}

function ActionBouton({ id, action, chemin, libelle, second, danger }: { id: string; action: string; chemin: string; libelle: string; second?: boolean; danger?: boolean }) {
  return (
    <form action={changerStatutDemande}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="retour" value={chemin} />
      <button type="submit" className={`btn btn-petit${second ? " btn-second" : ""}${danger ? " btn-danger" : ""}`}>{libelle}</button>
    </form>
  );
}
