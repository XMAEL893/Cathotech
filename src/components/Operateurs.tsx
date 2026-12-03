export const OPERATEURS = [
  { id: "ORANGE_MONEY", nom: "Orange Money", couleur: "#F47A00" },
  { id: "MTN_MOMO", nom: "MTN MoMo", couleur: "#E8B800" },
  { id: "MOOV_MONEY", nom: "Moov Money", couleur: "#0067B1" },
  { id: "WAVE", nom: "Wave", couleur: "#1DC4FF" },
];

export function ChoixOperateur() {
  return (
    <fieldset>
      <legend>Choisissez votre opérateur</legend>
      <div className="choix-grille">
        {OPERATEURS.map((o, i) => (
          <label className="choix" key={o.id} style={{ justifyContent: "flex-start" }}>
            <input type="radio" name="mode" value={o.id} defaultChecked={i === 0} required />
            <span className="pastille" style={{ background: o.couleur }} aria-hidden="true" />
            {o.nom}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
