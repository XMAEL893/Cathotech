import Link from "next/link";
import { db } from "@/lib/db";
import { utilisateurCourant } from "@/lib/auth";
import { libelleMesse } from "@/lib/service";

export const metadata = { title: "Service de messe" };
export const dynamic = "force-dynamic";

export default async function Service() {
  const u = await utilisateurCourant();
  const maintenant = new Date(Date.now() - 2 * 3600e3);
  const dans14 = new Date(Date.now() + 14 * 864e5);
  const mesMouvements = u
    ? (await db.mouvement.findMany({ where: { OR: [{ responsables: { some: { id: u.id } } }, { membres: { some: { utilisateurId: u.id, actif: true, enAttente: false } } }] }, select: { id: true } })).map((m) => m.id)
    : [];
  const [messes, mes] = await Promise.all([
    db.messeService.findMany({ where: { debut: { gte: maintenant, lt: dans14 } }, include: { affectations: { orderBy: { role: "asc" } } }, orderBy: { debut: "asc" } }),
    u
      ? db.affectationService.findMany({
          where: { messe: { debut: { gte: maintenant } }, OR: [{ utilisateurId: u.id }, { mouvementId: { in: mesMouvements } }] },
          include: { messe: true },
          orderBy: { messe: { debut: "asc" } },
          take: 10,
        })
      : [],
  ]);
  const maj = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
  return (
    <main className="page page-etroite">
      <h1>Service de messe</h1>
      <p className="muted">Qui lit, qui sert à l&apos;autel, quelle chorale anime : le planning des deux prochaines semaines.</p>
      {u && (
        <section className="carte">
          <h2>Mon service</h2>
          {mes.length === 0 ? <p className="muted">Vous n&apos;avez pas de service prévu pour l&apos;instant.</p> : mes.map((a) => (
            <div className="ligne" key={a.id}>
              <div className="pile"><strong>{a.role}</strong><span className="muted petit">{maj(libelleMesse(a.messe))}{a.mouvementId ? ` · avec ${a.nom}` : ""}</span></div>
            </div>
          ))}
        </section>
      )}
      {messes.length === 0 && <p className="carte muted">Le planning n&apos;est pas encore publié.</p>}
      {messes.map((m) => (
        <section className="carte" key={m.id}>
          <h2>{maj(libelleMesse(m))}</h2>
          {m.affectations.length === 0 && <p className="muted petit">Pas encore de service attribué.</p>}
          {m.affectations.map((a) => (
            <div className="ligne" key={a.id}><span className="muted">{a.role}</span><span style={{ textAlign: "right" }}>{a.nom}</span></div>
          ))}
          {m.notes && <p className="petit" style={{ marginBottom: 0 }}>{m.notes}</p>}
        </section>
      ))}
      {!u && <Link href="/connexion?retour=/service" className="btn" style={{ alignSelf: "flex-start" }}>Se connecter pour voir mon service</Link>}
    </main>
  );
}
