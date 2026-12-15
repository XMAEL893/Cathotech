import { OngletsLiturgie } from "@/components/EnteteLiturgie";

export const metadata = { title: "La Bible" };

type Livre = [code: string, nom: string, premier?: string];

const ANCIEN: { titre: string; livres: Livre[] }[] = [
  { titre: "Pentateuque", livres: [["Gn", "Genèse"], ["Ex", "Exode"], ["Lv", "Lévitique"], ["Nb", "Nombres"], ["Dt", "Deutéronome"]] },
  {
    titre: "Livres historiques",
    livres: [
      ["Jos", "Josué"], ["Jg", "Juges"], ["Rt", "Ruth"], ["1S", "1 Samuel"], ["2S", "2 Samuel"], ["1R", "1 Rois"], ["2R", "2 Rois"],
      ["1Ch", "1 Chroniques"], ["2Ch", "2 Chroniques"], ["Esd", "Esdras"], ["Ne", "Néhémie"], ["Tb", "Tobie"], ["Jdt", "Judith"],
      ["Est", "Esther", "0"], ["1M", "1 Martyrs d'Israël"], ["2M", "2 Martyrs d'Israël"],
    ],
  },
  { titre: "Livres sapientiaux", livres: [["Jb", "Job"], ["Ps", "Psaumes"], ["Pr", "Proverbes"], ["Qo", "Qohèleth"], ["Ct", "Cantique des cantiques"], ["Sg", "Sagesse"], ["Si", "Ben Sira", "0"]] },
  {
    titre: "Prophètes",
    livres: [
      ["Is", "Isaïe"], ["Jr", "Jérémie"], ["Lm", "Lamentations"], ["Ba", "Baruch"], ["Ez", "Ézékiel"], ["Dn", "Daniel"],
      ["Os", "Osée"], ["Jl", "Joël"], ["Am", "Amos"], ["Ab", "Abdias", "0"], ["Jon", "Jonas"], ["Mi", "Michée"], ["Na", "Nahoum"],
      ["Ha", "Habacuc"], ["So", "Sophonie"], ["Ag", "Aggée"], ["Za", "Zacharie"], ["Ml", "Malachie"],
    ],
  },
];

const NOUVEAU: { titre: string; livres: Livre[] }[] = [
  { titre: "Évangiles", livres: [["Mt", "Matthieu"], ["Mc", "Marc"], ["Lc", "Luc"], ["Jn", "Jean"]] },
  { titre: "Actes des Apôtres", livres: [["Ac", "Actes des Apôtres"]] },
  {
    titre: "Lettres de saint Paul",
    livres: [
      ["Rm", "Romains"], ["1Co", "1 Corinthiens"], ["2Co", "2 Corinthiens"], ["Ga", "Galates"], ["Ep", "Éphésiens"], ["Ph", "Philippiens"],
      ["Col", "Colossiens"], ["1Th", "1 Thessaloniciens"], ["2Th", "2 Thessaloniciens"], ["1Tm", "1 Timothée"], ["2Tm", "2 Timothée"],
      ["Tt", "Tite"], ["Phm", "Philémon"], ["He", "Hébreux"],
    ],
  },
  { titre: "Autres lettres et Apocalypse", livres: [["Jc", "Jacques"], ["1P", "1 Pierre"], ["2P", "2 Pierre"], ["1Jn", "1 Jean"], ["2Jn", "2 Jean"], ["3Jn", "3 Jean"], ["Jude", "Jude"], ["Ap", "Apocalypse"]] },
];

function Testament({ titre, groupes }: { titre: string; groupes: typeof ANCIEN }) {
  return (
    <section className="pile" style={{ gap: 14 }}>
      <h2 className="lect-rubrique">{titre}</h2>
      {groupes.map((g) => (
        <div key={g.titre} className="pile" style={{ gap: 8 }}>
          <span className="bib-groupe">{g.titre}</span>
          <div className="bib-livres">
            {g.livres.map(([code, nom, premier]) => (
              <a key={code} href={`https://www.aelf.org/bible/${code}/${premier ?? "1"}`} target="_blank" rel="noopener noreferrer">
                <span className="bib-code">{code}</span>
                <span>{nom}</span>
              </a>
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
      <p className="muted">Traduction officielle liturgique de l&apos;AELF. Choisissez un livre : il s&apos;ouvre sur aelf.org, au premier chapitre.</p>
      <Testament titre="Ancien Testament" groupes={ANCIEN} />
      <Testament titre="Nouveau Testament" groupes={NOUVEAU} />
      <p className="lect-source petit muted">Textes © AELF, Paris, tous droits réservés.</p>
    </main>
  );
}
