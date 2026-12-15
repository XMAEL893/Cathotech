import Link from "next/link";
import { OngletsLiturgie } from "@/components/EnteteLiturgie";
import { ANCIEN_TESTAMENT, NOUVEAU_TESTAMENT, NUMEROS_PSAUMES, type Groupe } from "@/lib/bible";

export const metadata = { title: "La Bible" };

function Testament({ titre, groupes }: { titre: string; groupes: Groupe[] }) {
  return (
    <section className="pile" style={{ gap: 14 }}>
      <h2 className="lect-rubrique">{titre}</h2>
      {groupes.map((g) => (
        <div key={g.titre} className="pile" style={{ gap: 8 }}>
          <span className="bib-groupe">{g.titre}</span>
          <div className="bib-livres">
            {g.livres.map((l) => (
              <Link key={l.code} href={`/lectures/bible/${l.code}/${l.premier ?? "1"}`}>
                <span className="bib-code">{l.code}</span>
                <span>{l.nom}</span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

export default function Bible() {
  return (
    <main className="page page-etroite lect">
      <OngletsLiturgie vue="bible" />
      <h1 className="lect-h1">La Bible</h1>
      <p className="muted">Traduction officielle liturgique. Choisissez un livre ou un psaume.</p>
      <nav className="lect-sommaire" aria-label="Aller à">
        <a href="#ancien">Ancien Testament</a>
        <a href="#psaumes">Psaumes</a>
        <a href="#nouveau">Nouveau Testament</a>
      </nav>
      <div id="ancien" className="bib-ancre"><Testament titre="Ancien Testament" groupes={ANCIEN_TESTAMENT} /></div>
      <section id="psaumes" className="pile bib-ancre" style={{ gap: 12 }}>
        <h2 className="lect-rubrique">Psaumes</h2>
        <div className="bib-psaumes">
          {NUMEROS_PSAUMES.map((n) => <Link key={n} href={`/lectures/bible/Ps/${n}`}>{n}</Link>)}
        </div>
      </section>
      <div id="nouveau" className="bib-ancre"><Testament titre="Nouveau Testament" groupes={NOUVEAU_TESTAMENT} /></div>
      <p className="lect-source petit muted">Textes © AELF, Paris, tous droits réservés.</p>
    </main>
  );
}
