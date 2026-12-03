import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { peutGererCeb } from "@/lib/droits";
import { envoyerMessageCeb } from "@/app/actions/annonces";
import { dateCourte, dateLongue, fcfa, jourUtc, LIBELLE_TOUR } from "@/lib/format";

export const metadata = { title: "Ma CEB" };
export const dynamic = "force-dynamic";

export default async function MaCeb({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const u = await exigerConnexion(`/ceb/${id}`);
  if (!(await peutGererCeb(u, id))) redirect("/");
  const aujourdhui = jourUtc();
  const annee = aujourdhui.getUTCFullYear();
  const ceb = await db.ceb.findUnique({
    where: { id },
    include: {
      familles: { include: { membres: { orderBy: { prenoms: "asc" } } }, orderBy: { nom: "asc" } },
      membres: { select: { id: true, nom: true, prenoms: true, telephone: true, _count: { select: { abonnementsPush: true } } }, orderBy: { nom: "asc" } },
      malades: { where: { actif: true }, include: { visites: { where: { faite: true }, orderBy: { date: "desc" }, take: 1 } } },
      tours: { where: { date: { gte: aujourdhui } }, orderBy: { date: "asc" }, take: 10 },
      responsables: { select: { prenoms: true, nom: true } },
    },
  });
  if (!ceb) notFound();
  const contrib = await db.contribution.groupBy({ by: ["type"], where: { cebId: id, annee, statut: "PAYEE" }, _sum: { montant: true }, _count: true });
  const total = contrib.reduce((s, c) => s + (c._sum.montant ?? 0), 0);
  const nbPersonnes = ceb.familles.reduce((s, f) => s + f.membres.length, 0);
  const abonnes = ceb.membres.filter((m) => m._count.abonnementsPush > 0).length;

  return (
    <main className="page">
      <h1>{ceb.nom}</h1>
      <p className="muted">{ceb.quartier ? `${ceb.quartier} · ` : ""}Responsable(s) : {ceb.responsables.map((r) => `${r.prenoms} ${r.nom}`).join(", ") || "—"}</p>
      {sp.ok && <p className="alerte alerte-ok" role="status">{sp.ok}</p>}
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}

      <div className="grille-tuiles">
        <div className="carte tuile"><span className="muted petit">Familles</span><span className="valeur">{ceb.familles.length}</span></div>
        <div className="carte tuile"><span className="muted petit">Personnes dans le fichier</span><span className="valeur">{nbPersonnes}</span></div>
        <div className="carte tuile"><span className="muted petit">Comptes dans l&apos;application</span><span className="valeur">{ceb.membres.length}</span></div>
        <div className="carte tuile"><span className="muted petit">Dîme et denier {annee}</span><span className="valeur">{fcfa(total)}</span></div>
      </div>

      <div className="grille">
        <section className="carte">
          <h2>Prochains services de la CEB</h2>
          {ceb.tours.length === 0 && <p className="muted">Aucun service prévu au planning.</p>}
          {ceb.tours.map((t) => (
            <div className="ligne" key={t.id}><span>{LIBELLE_TOUR[t.type]}</span><span className="muted" style={{ textTransform: "capitalize" }}>{dateLongue(t.date)}</span></div>
          ))}
        </section>

        <section className="carte">
          <div className="rangee" style={{ justifyContent: "space-between" }}><h2>Malades de la CEB</h2><Link href="/signaler-malade">Signaler un malade</Link></div>
          {ceb.malades.length === 0 && <p className="muted">Aucun malade signalé.</p>}
          {ceb.malades.map((m) => (
            <div className="ligne" key={m.id}>
              <div className="pile"><span>{m.prenoms} {m.nom}</span><span className="muted petit">{[m.quartier, m.lieu, m.telephone].filter(Boolean).join(" · ")}</span></div>
              <span className="muted petit">{m.visites[0] ? `visité le ${dateCourte(m.visites[0].date)}` : "pas encore visité"}</span>
            </div>
          ))}
        </section>

        <section className="carte">
          <h2>Envoyer un message à la CEB</h2>
          <p className="muted petit">Notification gratuite sur le téléphone des membres qui l&apos;ont activée ({abonnes} sur {ceb.membres.length}).</p>
          <form action={envoyerMessageCeb} className="formulaire">
            <input type="hidden" name="cebId" value={ceb.id} />
            <label className="champ">Titre<input name="titre" placeholder="Ex. : Réunion de prière jeudi" required /></label>
            <label className="champ">Message<textarea name="contenu" rows={3} required /></label>
            <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Envoyer</button>
          </form>
        </section>
      </div>

      <h2>Familles ({ceb.familles.length})</h2>
      <div className="tableau-boite">
        <table>
          <thead><tr><th>Famille</th><th>Membres</th><th>Quartier · téléphone</th></tr></thead>
          <tbody>
            {ceb.familles.length === 0 && <tr><td colSpan={3} className="muted">Aucune famille rattachée à cette CEB. Le secrétariat les ajoute dans « Familles et paroissiens ».</td></tr>}
            {ceb.familles.map((f) => (
              <tr key={f.id}>
                <td style={{ fontWeight: 500 }}>{f.nom}</td>
                <td className="petit">
                  {f.membres.map((m) => (
                    <div key={m.id}>
                      {m.prenoms} {m.nom}
                      <span className="muted">{[m.baptise && "baptisé(e)", m.communie && "communion", m.confirme && "confirmé(e)", m.marieEglise && "marié(e) à l'église"].filter(Boolean).map((x) => ` · ${x}`).join("")}</span>
                    </div>
                  ))}
                </td>
                <td className="petit">{[f.quartier, f.telephone].filter(Boolean).join(" · ") || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Membres inscrits dans l&apos;application ({ceb.membres.length})</h2>
      <section className="carte">
        {ceb.membres.length === 0 && <p className="muted">Personne n&apos;a encore choisi cette CEB à l&apos;inscription.</p>}
        {ceb.membres.map((m) => (
          <div className="ligne" key={m.id}>
            <span>{m.prenoms} {m.nom}</span>
            <span className="muted">{m.telephone}{m._count.abonnementsPush ? " · notifications ✓" : ""}</span>
          </div>
        ))}
      </section>
    </main>
  );
}
