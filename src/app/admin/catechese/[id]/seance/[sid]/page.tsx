import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { enregistrerPresences } from "@/app/actions/catechese";
import { dateLongue } from "@/lib/format";

export default async function Appel({ params }: { params: Promise<{ id: string; sid: string }> }) {
  const { id, sid } = await params;
  const s = await db.seanceCatechese.findFirst({
    where: { id: sid, groupeId: id },
    include: { groupe: { include: { inscriptions: { where: { statut: { not: "ABANDON" } }, orderBy: [{ nom: "asc" }, { prenoms: "asc" }] } } }, presences: true },
  });
  if (!s) notFound();
  const dejaFait = s.presences.length > 0;
  const present = (iid: string) => (dejaFait ? !!s.presences.find((p) => p.inscriptionId === iid)?.present : true);
  return (
    <>
      <Link href={`/admin/catechese/${id}`}>← {s.groupe.nom}</Link>
      <h1>Appel du {dateLongue(s.date)}</h1>
      {s.theme && <p className="muted">Thème : {s.theme}</p>}
      <form action={enregistrerPresences} className="formulaire carte" style={{ maxWidth: 640 }}>
        <input type="hidden" name="seanceId" value={s.id} />
        <p className="muted petit">Décochez les absents.</p>
        {s.groupe.inscriptions.map((i) => (
          <label key={i.id} className="choix">
            <input type="checkbox" name="presents" value={i.id} defaultChecked={present(i.id)} />
            <span>{i.nom} {i.prenoms}</span>
            <span className="petit muted">présent(e)</span>
          </label>
        ))}
        <button className="btn" type="submit">Enregistrer l&apos;appel</button>
      </form>
    </>
  );
}
