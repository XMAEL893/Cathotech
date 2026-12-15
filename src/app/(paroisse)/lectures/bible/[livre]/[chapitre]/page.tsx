import Link from "next/link";
import { notFound } from "next/navigation";
import { OngletsLiturgie } from "@/components/EnteteLiturgie";
import { chapitreBible, lienAelfBible, NUMEROS_PSAUMES, trouverLivre } from "@/lib/bible";

type Params = { livre: string; chapitre: string };

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { livre, chapitre } = await params;
  const l = trouverLivre(livre);
  return { title: l ? (l.code === "Ps" ? `Psaume ${chapitre}` : `${l.nom} ${chapitre}`) : "La Bible" };
}

/** Coupe le verset aux signes de pause des psaumes (+ et *), affichés en rouge. */
function Texte({ t }: { t: string }) {
  const morceaux = t.split(/(\s[+*](?=\s|$))/);
  return <>{morceaux.map((m, i) => (/^\s[+*]$/.test(m) ? <span key={i} className="bib-pause">{m}</span> : m))}</>;
}

export default async function Chapitre({ params }: { params: Promise<Params> }) {
  const { livre, chapitre } = await params;
  const l = trouverLivre(livre);
  if (!l || !/^\d{1,3}[AB]?$/.test(chapitre)) notFound();
  const psaume = l.code === "Ps";
  const contenu = await chapitreBible(l.code, chapitre);

  const liste = psaume ? NUMEROS_PSAUMES : contenu?.chapitres.length ? contenu.chapitres : [chapitre];
  const tous = liste.includes(chapitre) ? liste : [...liste, chapitre].sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
  const i = tous.indexOf(chapitre);
  const avant = i > 0 ? tous[i - 1] : undefined;
  const apres = i < tous.length - 1 ? tous[i + 1] : undefined;
  const titre = psaume ? `Psaume ${chapitre}` : `${l.nom}${chapitre === "0" ? " · introduction" : `, chapitre ${chapitre}`}`;
  const lien = (c: string) => `/lectures/bible/${l.code}/${c}`;

  return (
    <main className="page page-etroite lect">
      <OngletsLiturgie vue="bible" />
      <div className="rangee petit">
        <Link href="/lectures/bible">← Tous les livres</Link>
      </div>
      <h1 className="lect-h1">{titre}</h1>

      {tous.length > 1 && (
        <details className="bib-chapitres">
          <summary>{psaume ? "Choisir un psaume" : "Choisir un chapitre"} <span className="lect-chevron" aria-hidden>▾</span></summary>
          <div className="bib-psaumes">
            {tous.map((c) => <Link key={c} href={lien(c)} className={c === chapitre ? "actif" : undefined} aria-current={c === chapitre ? "page" : undefined}>{c === "0" ? "Intro" : c}</Link>)}
          </div>
        </details>
      )}

      {contenu ? (
        <>
          <div className="lect-texte bib-texte">
            {contenu.versets.map((v, k) => (
              <p key={k}><sup>{v.numero}</sup><Texte t={v.texte} /></p>
            ))}
          </div>
          <SourceBible href={lienAelfBible(l.code, chapitre)} />
        </>
      ) : (
        <section className="carte">
          <h2>Ce chapitre n&apos;est pas disponible pour l&apos;instant</h2>
          <p className="muted">Vérifiez la connexion internet puis rechargez la page. Vous pouvez aussi le lire sur le site de l&apos;AELF.</p>
          <a className="btn btn-second" href={lienAelfBible(l.code, chapitre)} target="_blank" rel="noopener noreferrer">Ouvrir sur aelf.org</a>
        </section>
      )}

      <nav className="bib-suite" aria-label="Chapitres">
        {avant ? <Link className="btn btn-second btn-petit" href={lien(avant)}>← {psaume ? "Psaume" : "Chapitre"} {avant === "0" ? "intro" : avant}</Link> : <span />}
        {apres && <Link className="btn btn-second btn-petit" href={lien(apres)}>{psaume ? "Psaume" : "Chapitre"} {apres} →</Link>}
      </nav>
    </main>
  );
}

function SourceBible({ href }: { href: string }) {
  return (
    <p className="lect-source petit muted">
      Traduction officielle liturgique. Textes © AELF, Paris, tous droits réservés ·{" "}
      <a href={href} target="_blank" rel="noopener noreferrer">voir sur aelf.org</a>
    </p>
  );
}
