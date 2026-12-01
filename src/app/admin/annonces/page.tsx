import { db } from "@/lib/db";
import { publierAnnonce, supprimerAnnonce } from "@/app/actions/admin";
import { dateLongue } from "@/lib/format";
import { Message } from "@/components/Message";

export default async function Annonces({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const annonces = await db.annonce.findMany({ orderBy: { publieLe: "desc" }, take: 50 });
  return (
    <>
      <h1>Annonces</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <section className="carte" style={{ maxWidth: 720 }}>
        <h2>Publier une annonce</h2>
        <form action={publierAnnonce} className="formulaire">
          <label className="champ">Titre<input name="titre" required /></label>
          <label className="champ">Texte<textarea name="contenu" rows={4} required /></label>
          <label className="champ">Visible jusqu&apos;au (facultatif)<input type="date" name="expireLe" /></label>
          <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Publier</button>
        </form>
      </section>
      <div className="grille">
        {annonces.map((a) => (
          <section className="carte" key={a.id}>
            <h2>{a.titre}</h2>
            <p style={{ whiteSpace: "pre-line" }}>{a.contenu}</p>
            <p className="muted petit">Publiée le {dateLongue(a.publieLe)}{a.expireLe ? ` · visible jusqu'au ${dateLongue(a.expireLe)}` : ""}</p>
            <form action={supprimerAnnonce}><input type="hidden" name="id" value={a.id} /><button className="btn btn-petit btn-danger" type="submit">Supprimer</button></form>
          </section>
        ))}
      </div>
    </>
  );
}
