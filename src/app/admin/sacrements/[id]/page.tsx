import Link from "next/link";
import { notFound } from "next/navigation";
import { db, getParametres } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { supprimerActe } from "@/app/actions/sacrements";
import { dateNumerique, sacrementParType } from "@/lib/format";
import { FormActe } from "@/components/FormActe";
import { Message } from "@/components/Message";
import { BoutonImprimer } from "@/components/BoutonImprimer";
import { Croix } from "@/components/Icones";

export default async function Acte({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string; modifier?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const [a, p, u] = await Promise.all([
    db.acteSacrement.findUnique({ where: { id }, include: { acteBapteme: true } }),
    getParametres(),
    utilisateurCourant(),
  ]);
  if (!a) notFound();
  const s = sacrementParType(a.type);
  const gestion = aUnRole(u, ROLES_GESTION);
  const mariage = a.type === "MARIAGE";

  const bapteme = (date?: Date | null, lieu?: string | null, ministre?: string | null) =>
    [date ? `le ${dateNumerique(date)}` : "", lieu ? `à ${lieu}` : "", ministre ? `par ${ministre}` : ""].filter(Boolean).join(" ");
  const baptemePersonne =
    a.type === "BAPTEME" || a.type === "FUNERAILLES"
      ? null
      : [bapteme(a.baptemeDate, a.baptemeLieu, a.baptemeMinistre), a.acteBapteme ? `(acte ${a.acteBapteme.numero})` : ""].filter(Boolean).join(" ");
  const lignes: [string, string | null | undefined][] = mariage
    ? [
        ["Époux", `${a.nom} ${a.prenoms}`],
        ["Né le", [dateNumerique(a.dateNaissance), a.lieuNaissance].filter(Boolean).join(" à ")],
        ["Fils de", [a.pere, a.mere].filter(Boolean).join(" et ")],
        ["Baptisé", baptemePersonne],
        ["Épouse", `${a.conjointNom ?? ""} ${a.conjointPrenoms ?? ""}`],
        ["Fille de", [a.conjointPere, a.conjointMere].filter(Boolean).join(" et ")],
        ["Baptisée", bapteme(a.conjointBaptemeDate, a.conjointBaptemeLieu, a.conjointBaptemeMinistre)],
        ["Témoins", a.temoins],
      ]
    : [
        ["Nom et prénoms", `${a.nom} ${a.prenoms}`],
        ["Sexe", a.sexe],
        ["Né(e) le", [dateNumerique(a.dateNaissance), a.lieuNaissance].filter(Boolean).join(" à ")],
        ["Décédé(e) le", dateNumerique(a.dateDeces)],
        ["Père", a.pere],
        ["Mère", a.mere],
        ["Parrain", a.parrain],
        ["Marraine", a.marraine],
        ["Baptisé(e)", baptemePersonne],
      ];

  return (
    <>
      <div className="rangee sans-impression" style={{ justifyContent: "space-between" }}>
        <Link href={`/admin/sacrements?registre=${s.slug}`}>← Registre des {s.registre.toLowerCase()}</Link>
        <div className="rangee">
          <BoutonImprimer />
          {gestion && !sp.modifier && <Link className="btn btn-second" href={`/admin/sacrements/${a.id}?modifier=1`}>Modifier</Link>}
        </div>
      </div>
      <div className="sans-impression"><Message ok={sp.ok} erreur={sp.erreur} /></div>

      <article className="carte extrait" style={{ maxWidth: 720 }}>
        <div className="rangee" style={{ gap: 12 }}>
          <Croix />
          <div className="pile">
            <span className="muted petit">Paroisse</span>
            <strong>{p.nomParoisse}</strong>
          </div>
        </div>
        <h1 style={{ fontSize: 24 }}>Extrait du registre des {s.registre.toLowerCase()}</h1>
        <p className="muted">Acte n° <strong style={{ color: "var(--texte)" }}>{a.numero}</strong></p>
        <div>
          <div className="ligne"><span className="muted">Date de célébration</span><span style={{ textAlign: "right" }}>{dateNumerique(a.dateCelebration)}{a.lieu ? ` · ${a.lieu}` : ""}</span></div>
          {lignes.filter(([, v]) => v && v.trim()).map(([k, v]) => (
            <div className="ligne" key={k}><span className="muted">{k}</span><span style={{ textAlign: "right", fontWeight: 500 }}>{v}</span></div>
          ))}
          {a.celebrant && <div className="ligne"><span className="muted">Célébrant</span><span style={{ textAlign: "right" }}>{a.celebrant}</span></div>}
          {a.notes && <div className="ligne"><span className="muted">Mentions</span><span style={{ textAlign: "right", whiteSpace: "pre-line" }}>{a.notes}</span></div>}
        </div>
        <p className="muted petit" style={{ marginTop: 16 }}>Extrait certifié conforme au registre. Fait le {dateNumerique(new Date())}.</p>
        <div className="rangee" style={{ justifyContent: "flex-end", marginTop: 24 }}>
          <div className="pile" style={{ alignItems: "center", minWidth: 200 }}>
            <span className="muted petit">Le Curé, signature et cachet</span>
            <span style={{ height: 70 }} />
          </div>
        </div>
      </article>

      {gestion && sp.modifier && (
        <section className="carte sans-impression" style={{ maxWidth: 820 }}>
          <h2>Modifier l&apos;acte</h2>
          <FormActe type={a.type} acte={a} />
        </section>
      )}
      {aUnRole(u, ["ADMIN"]) && sp.modifier && (
        <form action={supprimerActe} className="sans-impression">
          <input type="hidden" name="id" value={a.id} />
          <button className="btn btn-danger btn-petit" type="submit">Supprimer cet acte du registre</button>
        </form>
      )}
    </>
  );
}
