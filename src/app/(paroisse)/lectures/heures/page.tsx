import Link from "next/link";
import { OFFICES, officeDuJour, type CleOffice, type PartieOffice } from "@/lib/lectures";
import { EnteteJour, isoJour, jourDemande, OngletsLiturgie, SourceAelf } from "@/components/EnteteLiturgie";

export const metadata = { title: "Liturgie des Heures" };

/** Office proposé par défaut selon l'heure à Abidjan (UTC). */
function officeDuMoment(): CleOffice {
  const h = new Date().getUTCHours();
  if (h < 5) return "lectures";
  if (h < 9) return "laudes";
  if (h < 11) return "tierce";
  if (h < 14) return "sexte";
  if (h < 16) return "none";
  if (h < 20) return "vepres";
  return "complies";
}

function Partie({ p }: { p: PartieOffice }) {
  if (p.genre !== "texte") {
    return (
      <div className={`heu-court heu-${p.genre}`}>
        <span className="heu-court-titre">{p.genre === "antienne" ? "Ant." : p.rubrique === "Verset" ? "V/" : "R/"}</span>
        <div dangerouslySetInnerHTML={{ __html: p.html }} />
      </div>
    );
  }
  return (
    <article className="lect-bloc heu-bloc" id={p.cle}>
      <h2 className="lect-rubrique">{p.rubrique}</h2>
      {(p.titre || p.reference) && (
        <p className="lect-titre">
          {p.titre}
          {p.reference && <span className="lect-ref">{p.titre ? " " : ""}({p.reference})</span>}
        </p>
      )}
      <div className="lect-texte" dangerouslySetInnerHTML={{ __html: p.html }} />
      {p.auteur && <p className="petit muted">{p.auteur}</p>}
    </article>
  );
}

export default async function Heures({ searchParams }: { searchParams: Promise<{ date?: string; office?: string }> }) {
  const sp = await searchParams;
  const jour = jourDemande(sp.date);
  const cle = isoJour(jour);
  const office = (OFFICES.find((o) => o.cle === sp.office)?.cle ?? officeDuMoment()) as CleOffice;
  const libelle = OFFICES.find((o) => o.cle === office)!.libelle;
  const contenu = await officeDuJour(office, cle);
  const lienAelf = `https://www.aelf.org/${cle}/romain/${office}`;

  return (
    <main className="page page-etroite lect">
      <OngletsLiturgie vue="heures" date={sp.date ? cle : undefined} />
      <EnteteJour jour={jour} base={`/lectures/heures?office=${office}&date=`} retour={`/lectures/heures?office=${office}`} nomJour={contenu?.nomJour} couleur={contenu?.couleur} />

      <nav className="lect-messes heu-offices" aria-label="Office">
        {OFFICES.map((o) => (
          <Link key={o.cle} href={`/lectures/heures?office=${o.cle}&date=${cle}`} className={o.cle === office ? "actif" : undefined} aria-current={o.cle === office ? "page" : undefined}>{o.libelle}</Link>
        ))}
      </nav>

      <h1 className="lect-h1">{libelle}</h1>

      {contenu ? (
        <>
          {contenu.parties.map((p, i) => <Partie key={`${p.cle}-${i}`} p={p} />)}
          <SourceAelf href={lienAelf} />
        </>
      ) : (
        <section className="carte">
          <h2>L&apos;office n&apos;est pas disponible pour l&apos;instant</h2>
          <p className="muted">Vérifiez la connexion internet puis rechargez la page. Vous pouvez aussi le prier directement sur le site de l&apos;AELF.</p>
          <a className="btn btn-second" href={lienAelf} target="_blank" rel="noopener noreferrer">Ouvrir sur aelf.org</a>
        </section>
      )}
    </main>
  );
}
