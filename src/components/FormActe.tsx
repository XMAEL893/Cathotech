import type { ActeSacrement, TypeSacrement } from "@prisma/client";
import { enregistrerActe } from "@/app/actions/sacrements";
import { dateIso } from "@/lib/format";

const d = (v?: Date | null) => (v ? dateIso(v) : "");

/** Formulaire d'un acte : les champs affichés dépendent du sacrement. */
export function FormActe({ type, acte, lieuParDefaut }: { type: TypeSacrement; acte?: ActeSacrement | null; lieuParDefaut?: string }) {
  const mariage = type === "MARIAGE";
  const funerailles = type === "FUNERAILLES";
  const avecParrains = type === "BAPTEME" || type === "CONFIRMATION";
  return (
    <form action={enregistrerActe} className="formulaire">
      {acte && <input type="hidden" name="id" value={acte.id} />}
      <input type="hidden" name="type" value={type} />

      <strong>Célébration</strong>
      <div className="form-ligne">
        <label className="champ">Date<input type="date" name="dateCelebration" defaultValue={d(acte?.dateCelebration)} required /></label>
        <label className="champ">Lieu<input name="lieu" defaultValue={acte?.lieu ?? lieuParDefaut ?? ""} placeholder="Église paroissiale" /></label>
        <label className="champ">Célébrant<input name="celebrant" defaultValue={acte?.celebrant ?? ""} placeholder="Père …" /></label>
      </div>

      <strong>{mariage ? "L'époux" : funerailles ? "Le ou la défunt(e)" : "La personne"}</strong>
      <div className="form-ligne">
        <label className="champ">Nom<input name="nom" defaultValue={acte?.nom ?? ""} required /></label>
        <label className="champ">Prénoms<input name="prenoms" defaultValue={acte?.prenoms ?? ""} required /></label>
        {!mariage && (
          <label className="champ">Sexe
            <select name="sexe" defaultValue={acte?.sexe ?? ""}><option value="">—</option><option>Masculin</option><option>Féminin</option></select>
          </label>
        )}
      </div>
      <div className="form-ligne">
        <label className="champ">Date de naissance<input type="date" name="dateNaissance" defaultValue={d(acte?.dateNaissance)} /></label>
        <label className="champ">Lieu de naissance<input name="lieuNaissance" defaultValue={acte?.lieuNaissance ?? ""} /></label>
        {funerailles && <label className="champ">Date du décès<input type="date" name="dateDeces" defaultValue={d(acte?.dateDeces)} /></label>}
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

      {mariage && (
        <>
          <strong>L&apos;épouse</strong>
          <div className="form-ligne">
            <label className="champ">Nom<input name="conjointNom" defaultValue={acte?.conjointNom ?? ""} required /></label>
            <label className="champ">Prénoms<input name="conjointPrenoms" defaultValue={acte?.conjointPrenoms ?? ""} required /></label>
          </div>
          <label className="champ">Témoins<input name="temoins" defaultValue={acte?.temoins ?? ""} placeholder="Noms des témoins, séparés par des virgules" /></label>
        </>
      )}

      <label className="champ">Mentions et remarques<textarea name="notes" rows={3} defaultValue={acte?.notes ?? ""} placeholder="Ex. : confirmé(e) le …, marié(e) le … (mentions marginales)" /></label>
      <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>{acte ? "Enregistrer les modifications" : "Inscrire au registre"}</button>
    </form>
  );
}
