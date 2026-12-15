import Link from "next/link";
import { lienLectures } from "@/lib/liturgie";
import { lecturesDuJour, type Lecture } from "@/lib/lectures";
import { EnteteJour, isoJour, jourDemande, OngletsLiturgie, SourceAelf } from "@/components/EnteteLiturgie";

export const metadata = { title: "Lectures du jour" };

const ancre = (l: Lecture, i: number) => `${l.type || "lecture"}-${i}`;

function Bloc({ l, id }: { l: Lecture; id: string }) {
  return (
    <article className={`lect-bloc${l.type === "evangile" ? " lect-evangile" : ""}`} id={id}>
      <h2 className="lect-rubrique">{l.rubrique}</h2>
      {(l.titre || l.reference) && (
        <p className="lect-titre">
          {l.titre}
          {l.reference && <span className="lect-ref"> ({l.reference})</span>}
        </p>
      )}
      {l.refrain && (
        <div className="lect-refrain">
          <span className="lect-r">R/</span>
          <div dangerouslySetInnerHTML={{ __html: l.refrain }} />
        </div>
      )}
      {l.acclamation && (
        <div className="lect-acclamation">
          <span className="lect-acclamation-titre">Acclamation{l.referenceAcclamation ? ` (${l.referenceAcclamation})` : ""}</span>
          <div dangerouslySetInnerHTML={{ __html: l.acclamation }} />
        </div>
      )}
      {l.intro && <p className="lect-intro">{l.intro}</p>}
      <div className="lect-texte" dangerouslySetInnerHTML={{ __html: l.html }} />
    </article>
  );
}

export default async function Lectures({ searchParams }: { searchParams: Promise<{ date?: string; messe?: string }> }) {
  const sp = await searchParams;
  const jour = jourDemande(sp.date);
  const cle = isoJour(jour);
  const lectures = await lecturesDuJour(cle);
  const messes = lectures?.messes ?? [];
  const choix = Math.min(Math.max(Number(sp.messe) || 0, 0), Math.max(messes.length - 1, 0));
  const messe = messes[choix];

  return (
    <main className="page page-etroite lect">
      <OngletsLiturgie vue="messe" date={sp.date ? cle : undefined} />
      <EnteteJour jour={jour} base="/lectures?date=" retour="/lectures" nomJour={lectures?.nomJour} couleur={lectures?.couleur} />

      <h1 className="lect-h1">Lectures de la messe</h1>

      {messes.length > 1 && (
        <nav className="lect-messes" aria-label="Messe">
          {messes.map((m, i) => (
            <Link key={i} href={`/lectures?date=${cle}&messe=${i}`} className={i === choix ? "actif" : undefined} aria-current={i === choix ? "page" : undefined}>{m.nom}</Link>
          ))}
        </nav>
      )}

      {messe ? (
        <>
          <nav className="lect-sommaire" aria-label="Aller à">
            {messe.lectures.map((l, i) => <a key={i} href={`#${ancre(l, i)}`}>{l.rubrique}</a>)}
          </nav>
          {messe.lectures.map((l, i) => <Bloc key={i} l={l} id={ancre(l, i)} />)}
          <SourceAelf href={lienLectures(jour)} />
        </>
      ) : (
        <section className="carte">
          <h2>Les lectures ne sont pas disponibles pour l&apos;instant</h2>
          <p className="muted">Vérifiez la connexion internet puis rechargez la page. Vous pouvez aussi les lire directement sur le site de l&apos;AELF.</p>
          <a className="btn btn-second" href={lienLectures(jour)} target="_blank" rel="noopener noreferrer">Ouvrir les lectures sur aelf.org</a>
        </section>
      )}
    </main>
  );
}
