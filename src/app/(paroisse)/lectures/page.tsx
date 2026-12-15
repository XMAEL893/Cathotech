import Link from "next/link";
import { jourUtc } from "@/lib/format";
import { COULEURS, jourLiturgique, LIBELLE_TEMPS, lienLectures } from "@/lib/liturgie";
import { lecturesDuJour, type Lecture } from "@/lib/lectures";
import { ChoixJour } from "@/components/ChoixJour";

export const metadata = { title: "Lectures du jour" };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const dateCourte = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dateLongue = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const ancre = (l: Lecture, i: number) => `${l.type || "lecture"}-${i}`;

function Bloc({ l, id }: { l: Lecture; id: string }) {
  const evangile = l.type === "evangile";
  return (
    <article className={`lect-bloc${evangile ? " lect-evangile" : ""}`} id={id}>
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
  const aujourdhui = jourUtc();
  const demandee = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? new Date(`${sp.date}T00:00:00Z`) : aujourdhui;
  const jour = isNaN(demandee.getTime()) ? aujourdhui : demandee;
  const cle = iso(jour);
  const [liturgie, lectures] = [jourLiturgique(jour), await lecturesDuJour(cle)];
  const couleur = lectures?.couleur ?? liturgie.couleur;
  const hex = COULEURS[couleur].hex;
  const nomJour = lectures?.nomJour ?? liturgie.nom;
  const messes = lectures?.messes ?? [];
  const choix = Math.min(Math.max(Number(sp.messe) || 0, 0), Math.max(messes.length - 1, 0));
  const messe = messes[choix];
  const veille = iso(new Date(jour.getTime() - 864e5));
  const lendemain = iso(new Date(jour.getTime() + 864e5));

  return (
    <main className="page page-etroite lect" style={{ ["--couleur-jour" as string]: hex }}>
      <nav className="lect-onglets" aria-label="Prier avec la liturgie">
        <span className="actif" aria-current="page">La Messe</span>
        <a href={`https://www.aelf.org/${cle}/romain/laudes`} target="_blank" rel="noopener noreferrer">Les Heures</a>
        <a href="https://www.aelf.org/bible" target="_blank" rel="noopener noreferrer">La Bible</a>
      </nav>

      <div className="lect-entete">
        <ChoixJour valeur={cle} libelle={dateCourte.format(jour)} precedent={veille} suivant={lendemain} />
        <div className="lect-jour">
          <span className={`lect-croix${couleur === "BLANC" ? " clair" : ""}`} title={`Couleur liturgique : ${COULEURS[couleur].libelle}`} aria-hidden>✚</span>
          <div className="pile">
            <strong>{nomJour}</strong>
            <span className="petit muted">
              {dateLongue.format(jour).replace(/^./, (c) => c.toUpperCase())} · {LIBELLE_TEMPS[liturgie.temps]} · couleur {COULEURS[couleur].libelle.toLowerCase()}
            </span>
          </div>
        </div>
        {iso(aujourdhui) !== cle && <Link className="lect-retour petit" href="/lectures">Revenir à aujourd&apos;hui</Link>}
      </div>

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
          <p className="lect-source petit muted">
            Traduction liturgique officielle. Textes © AELF, Paris, tous droits réservés ·{" "}
            <a href={lienLectures(jour)} target="_blank" rel="noopener noreferrer">voir sur aelf.org</a>
          </p>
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
