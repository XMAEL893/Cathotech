import type { ActeSacrement, TypeSacrement } from "@prisma/client";
import { enregistrerActe } from "@/app/actions/sacrements";
import { dateIso } from "@/lib/format";

const d = (v?: Date | null) => (v ? dateIso(v) : "");

/** Formulaire d'un acte : les champs affichés dépendent du sacrement. */
export function FormActe({ type, acte, lieuParDefaut, prerempli }: { type: TypeSacrement; acte?: ActeSacrement | null; lieuParDefaut?: string; prerempli?: { nom?: string; prenoms?: string; dateNaissance?: string; conjointNom?: string; conjointPrenoms?: string; dateCelebration?: string; celebrant?: string; dateDeces?: string; lien?: string } }) {
  const mariage = type === "MARIAGE";
  const funerailles = type === "FUNERAILLES";
  const avecParrains = type === "BAPTEME" || type === "CONFIRMATION";
  const avecBapteme = type === "PREMIERE_COMMUNION" || type === "CONFIRMATION" || type === "MARIAGE";
  return (
    <form action={enregistrerActe} className="formulaire">
      {acte && <input type="hidden" name="id" value={acte.id} />}
      <input type="hidden" name="type" value={type} />
      {!acte && prerempli?.lien && <input type="hidden" name="lien" value={prerempli.lien} />}

      <strong>Célébration</strong>
      <div className="form-ligne">
        <label className="champ">Date<input type="date" name="dateCelebration" defaultValue={d(acte?.dateCelebration) || prerempli?.dateCelebration || ""} required /></label>
        <label className="champ">Lieu<input name="lieu" defaultValue={acte?.lieu ?? lieuParDefaut ?? ""} placeholder="Église paroissiale" /></label>
        <label className="champ">Célébrant<input name="celebrant" defaultValue={acte?.celebrant ?? prerempli?.celebrant ?? ""} placeholder="Père …" /></label>
      </div>

      <strong>{mariage ? "L'époux" : funerailles ? "Le ou la défunt(e)" : "La personne"}</strong>
      <div className="form-ligne">
        <label className="champ">Nom<input name="nom" defaultValue={acte?.nom ?? prerempli?.nom ?? ""} required /></label>
        <label className="champ">Prénoms<input name="prenoms" defaultValue={acte?.prenoms ?? prerempli?.prenoms ?? ""} required /></label>
        {!mariage && (
          <label className="champ">Sexe
            <select name="sexe" defaultValue={acte?.sexe ?? ""}><option value="">—</option><option>Masculin</option><option>Féminin</option></select>
          </label>
        )}
      </div>
      <div className="form-ligne">
        <label className="champ">Date de naissance<input type="date" name="dateNaissance" defaultValue={d(acte?.dateNaissance) || prerempli?.dateNaissance || ""} /></label>
        <label className="champ">Lieu de naissance<input name="lieuNaissance" defaultValue={acte?.lieuNaissance ?? ""} /></label>
        {funerailles && <label className="champ">Date du décès<input type="date" name="dateDeces" defaultValue={d(acte?.dateDeces) || prerempli?.dateDeces || ""} /></label>}
      </div>
      <div className="form-ligne">
        <label className="champ">{mariage ? "Père de l'époux" : "Père"}<input name="pere" defaultValue={acte?.pere ?? ""} /></label>
        <label className="champ">{mariage ? "Mère de l'époux" : "Mère"}<input name="mere" defaultValue={acte?.mere ?? ""} /></label>
      </div>

      {avecParrains && (
        <div className="form-ligne">
          <label className="champ">Parrain<input name="parrain" defaultValue={acte?.parrain ?? ""} /></label>
          <label className="champ">Marraine<input name="marraine" defaultValue={acte?.marraine ?? ""} /></label>
        </div>
      )}

      {avecBapteme && (
        <BlocBapteme
          titre={mariage ? "Baptême de l'époux" : "Baptême"}
          prefixe=""
          numero={acte?.acteBaptemeId ? "lie" : ""}
          date={d(acte?.baptemeDate)}
          lieu={acte?.baptemeLieu ?? ""}
          ministre={acte?.baptemeMinistre ?? ""}
        />
      )}

      {mariage && (
        <>
          <strong>L&apos;épouse</strong>
          <div className="form-ligne">
            <label className="champ">Nom<input name="conjointNom" defaultValue={acte?.conjointNom ?? prerempli?.conjointNom ?? ""} required /></label>
            <label className="champ">Prénoms<input name="conjointPrenoms" defaultValue={acte?.conjointPrenoms ?? prerempli?.conjointPrenoms ?? ""} required /></label>
          </div>
          <div className="form-ligne">
            <label className="champ">Père de l&apos;épouse<input name="conjointPere" defaultValue={acte?.conjointPere ?? ""} /></label>
            <label className="champ">Mère de l&apos;épouse<input name="conjointMere" defaultValue={acte?.conjointMere ?? ""} /></label>
          </div>
          <BlocBapteme
            titre="Baptême de l'épouse"
            prefixe="conjoint"
            date={d(acte?.conjointBaptemeDate)}
            lieu={acte?.conjointBaptemeLieu ?? ""}
            ministre={acte?.conjointBaptemeMinistre ?? ""}
          />
          <label className="champ">Témoins<input name="temoins" defaultValue={acte?.temoins ?? ""} placeholder="Noms des témoins, séparés par des virgules" /></label>
        </>
      )}

      <label className="champ">Mentions et remarques<textarea name="notes" rows={3} defaultValue={acte?.notes ?? ""} placeholder="Ex. : confirmé(e) le …, marié(e) le … (mentions marginales)" /></label>
      <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>{acte ? "Enregistrer les modifications" : "Inscrire au registre"}</button>
    </form>
  );
}

/** Baptême reçu avant (ou ailleurs) : numéro d'acte s'il est dans le registre, sinon date, paroisse et ministre. */
function BlocBapteme({ titre, prefixe, numero, date, lieu, ministre }: { titre: string; prefixe: "" | "conjoint"; numero?: string; date: string; lieu: string; ministre: string }) {
  const n = (k: string) => (prefixe ? `${prefixe}${k[0].toUpperCase()}${k.slice(1)}` : k);
  return (
    <fieldset style={{ border: "1px solid var(--ligne)", borderRadius: 10, padding: 12 }}>
      <legend style={{ padding: "0 6px" }}>{titre}</legend>
      {prefixe === "" && (
        <label className="champ">N° de l&apos;acte de baptême, s&apos;il est dans ce registre
          <input name="numeroBapteme" placeholder={numero === "lie" ? "Déjà relié au registre" : "Ex. : B-2026-0001 (sinon, laissez vide)"} />
        </label>
      )}
      <p className="muted petit">Baptisé(e) avant le logiciel ou dans une autre paroisse : remplissez ces champs.{prefixe === "" ? " Si la personne est déjà dans le registre des baptêmes, l'application la retrouve toute seule." : ""}</p>
      <div className="form-ligne">
        <label className="champ">Date du baptême<input type="date" name={n("baptemeDate")} defaultValue={date} /></label>
        <label className="champ">Paroisse et ville<input name={n("baptemeLieu")} defaultValue={lieu} placeholder="Ex. : Saint-Paul, Abidjan-Plateau" /></label>
        <label className="champ">Baptisé(e) par<input name={n("baptemeMinistre")} defaultValue={ministre} placeholder="Ex. : Père Jean Kouamé" /></label>
      </div>
    </fieldset>
  );
}
