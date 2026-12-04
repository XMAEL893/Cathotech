import Link from "next/link";
import type { DemandeExtrait, StatutExtrait } from "@prisma/client";
import { db, getParametres } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { enregistrerTarifExtrait, traiterExtrait } from "@/app/actions/extraits";
import { CLASSE_STATUT_EXTRAIT, dateCourte, dateNumerique, fcfa, LIBELLE_PAIEMENT, LIBELLE_STATUT_EXTRAIT, sacrementParType } from "@/lib/format";
import { Message } from "@/components/Message";

export const metadata = { title: "Demandes d'extraits" };

const VUES: { id: string; libelle: string; statuts: StatutExtrait[] }[] = [
  { id: "a-preparer", libelle: "À préparer", statuts: ["A_PREPARER"] },
  { id: "prets", libelle: "Prêts à retirer", statuts: ["PRET"] },
  { id: "paiement", libelle: "Paiement attendu", statuts: ["EN_ATTENTE_PAIEMENT"] },
  { id: "historique", libelle: "Terminées", statuts: ["RETIRE", "INTROUVABLE", "ANNULE"] },
];

function Action({ e, vue, action, libelle, style = "btn-second", note = false }: { e: DemandeExtrait; vue: string; action: string; libelle: string; style?: string; note?: boolean }) {
  return (
    <form action={traiterExtrait} className="rangee" style={{ gap: 6 }}>
      <input type="hidden" name="id" value={e.id} />
      <input type="hidden" name="vue" value={vue} />
      <input type="hidden" name="action" value={action} />
      {note && <input name="note" placeholder="Message au demandeur" style={{ minHeight: 36, padding: "4px 10px", width: 220 }} />}
      <button className={`btn btn-petit ${style}`} type="submit">{libelle}</button>
    </form>
  );
}

export default async function ExtraitsAdmin({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string; vue?: string }> }) {
  const sp = await searchParams;
  const u = await utilisateurCourant();
  const gestion = aUnRole(u, ROLES_GESTION);
  const vue = VUES.find((v) => v.id === sp.vue) ?? VUES[0];
  const [p, comptes, demandes] = await Promise.all([
    getParametres(),
    db.demandeExtrait.groupBy({ by: ["statut"], _count: true }),
    db.demandeExtrait.findMany({ where: { statut: { in: vue.statuts } }, include: { acte: true }, orderBy: { creeLe: vue.id === "historique" ? "desc" : "asc" }, take: 200 }),
  ]);
  const nb = (v: (typeof VUES)[number]) => comptes.filter((c) => v.statuts.includes(c.statut)).reduce((s, c) => s + c._count, 0);
  // Actes du registre qui pourraient correspondre à chaque demande pas encore reliée.
  const candidats = await Promise.all(
    demandes.map((d) =>
      d.acteId || !["A_PREPARER", "EN_ATTENTE_PAIEMENT"].includes(d.statut)
        ? []
        : db.acteSacrement.findMany({
            where: { type: d.type, nom: { contains: d.nom.split(" ")[0], mode: "insensitive" }, prenoms: { contains: d.prenoms.split(" ")[0], mode: "insensitive" } },
            orderBy: { dateCelebration: "desc" },
            take: 5,
          }),
    ),
  );

  return (
    <>
      <h1>Demandes d&apos;extraits</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <nav className="onglets" aria-label="Filtrer les demandes" style={{ marginBottom: 16 }}>
        {VUES.map((v) => (
          <Link key={v.id} href={`/admin/extraits?vue=${v.id}`} aria-current={v.id === vue.id ? "page" : undefined}>
            {v.libelle} ({nb(v)})
          </Link>
        ))}
      </nav>

      <section className="carte">
        {demandes.length === 0 && <p className="muted">Aucune demande ici.</p>}
        {demandes.map((d, i) => (
          <div className="ligne" key={d.id} style={{ alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
            <div className="pile" style={{ flex: "1 1 320px" }}>
              <strong>Extrait de {sacrementParType(d.type).libelle.toLowerCase()} · {d.prenoms} {d.nom}{d.copies > 1 ? ` (${d.copies} copies)` : ""}</strong>
              <span className="muted petit">
                {[d.dateNaissance && `né(e) le ${dateNumerique(d.dateNaissance)}`, d.pere && `père : ${d.pere}`, d.mere && `mère : ${d.mere}`, d.dateSacrement && `sacrement : ${d.dateSacrement}`, d.lieuSacrement].filter(Boolean).join(" · ") || "Aucun détail donné"}
              </span>
              <span className="muted petit">
                Demandé par {d.demandeur}{d.telephone ? ` · ${d.telephone}` : ""} · {dateCourte(d.creeLe)} · réf. {d.reference}{d.motif ? ` · pour : ${d.motif}` : ""}
              </span>
              <span className="muted petit">{d.montant ? `${fcfa(d.montant)} · ${d.payeeLe ? `payé${d.modePaiement ? ` (${LIBELLE_PAIEMENT[d.modePaiement]})` : ""}` : "pas encore payé"}` : "Gratuit"}</span>
              {d.note && <span className="petit">Message : {d.note}</span>}
              {d.acte ? (
                <span className="petit">Acte du registre : <Link href={`/admin/sacrements/${d.acte.id}`}>{d.acte.numero} · {d.acte.prenoms} {d.acte.nom} · {dateNumerique(d.acte.dateCelebration)}</Link> (ouvrez-le pour imprimer l&apos;extrait)</span>
              ) : candidats[i].length > 0 ? (
                <form action={traiterExtrait} className="rangee" style={{ gap: 6 }}>
                  <input type="hidden" name="id" value={d.id} /><input type="hidden" name="vue" value={vue.id} /><input type="hidden" name="action" value="relier" />
                  <select name="acteId" style={{ minHeight: 36 }} aria-label="Acte du registre">
                    {candidats[i].map((a) => <option key={a.id} value={a.id}>{a.numero} · {a.prenoms} {a.nom} · {dateNumerique(a.dateCelebration)}</option>)}
                  </select>
                  <button className="btn btn-petit btn-second" type="submit">Relier cet acte</button>
                </form>
              ) : (
                ["A_PREPARER", "EN_ATTENTE_PAIEMENT"].includes(d.statut) && (
                  <span className="petit muted">
                    Aucun acte correspondant dans le registre du logiciel : cherchez dans le registre papier.{" "}
                    <Link href={`/admin/sacrements?registre=${sacrementParType(d.type).slug}&q=${encodeURIComponent(d.nom)}`}>Chercher par nom</Link>
                  </span>
                )
              )}
            </div>
            <div className="pile" style={{ alignItems: "flex-end", gap: 6 }}>
              <span className={CLASSE_STATUT_EXTRAIT[d.statut]}>{LIBELLE_STATUT_EXTRAIT[d.statut]}</span>
              {d.statut === "A_PREPARER" && (
                <>
                  <Action e={d} vue={vue.id} action="pret" libelle="Prêt : prévenir le demandeur" style="" />
                  <Action e={d} vue={vue.id} action="introuvable" libelle="Acte introuvable" style="btn-danger" note />
                </>
              )}
              {d.statut === "PRET" && <Action e={d} vue={vue.id} action="retire" libelle="Retiré par le demandeur" style="" />}
              {d.statut === "EN_ATTENTE_PAIEMENT" && (
                <>
                  {gestion && <Action e={d} vue={vue.id} action="encaisser" libelle={`Payé en espèces (${fcfa(d.montant)})`} />}
                  <Action e={d} vue={vue.id} action="annuler" libelle="Annuler" style="btn-danger" />
                </>
              )}
            </div>
          </div>
        ))}
      </section>

      {gestion && (
        <section className="carte" style={{ marginTop: 20 }}>
          <h2>Prix d&apos;un extrait</h2>
          <form action={enregistrerTarifExtrait} className="rangee" style={{ alignItems: "flex-end" }}>
            <label className="champ" style={{ margin: 0 }}>Prix par copie (F CFA, 0 = gratuit)<input name="tarifExtrait" inputMode="numeric" defaultValue={p.tarifExtrait} style={{ width: 200 }} /></label>
            <button className="btn btn-second" type="submit">Enregistrer</button>
          </form>
          <p className="muted petit">Les extraits payés s&apos;ajoutent automatiquement à la comptabilité (rubrique « Extraits d&apos;actes »).</p>
        </section>
      )}
    </>
  );
}
