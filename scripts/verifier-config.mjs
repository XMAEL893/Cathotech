// Vérifie la configuration avant la mise en ligne, avec des messages clairs en français.
const erreurs = [];
const url = (process.env.DATABASE_URL ?? "").trim();
if (!url) erreurs.push("DATABASE_URL est absente. Ajoutez-la dans Vercel › Settings › Environment Variables (cochez Production).");
else if (!/^postgres(ql)?:\/\//.test(url))
  erreurs.push(`DATABASE_URL doit commencer par « postgresql:// ». Elle commence actuellement par « ${url.slice(0, 12)}… ». Copiez seulement l'adresse, sans « psql », sans guillemets ni espaces.`);
if ((process.env.SESSION_SECRET ?? "").length < 32) erreurs.push("SESSION_SECRET est absente ou fait moins de 32 caractères.");
if ((process.env.ADMIN_MOT_DE_PASSE ?? "").length < 8) erreurs.push("ADMIN_MOT_DE_PASSE est absente ou fait moins de 8 caractères.");
if (erreurs.length) {
  console.error("\n=== CATHOTech : configuration incomplète ===\n- " + erreurs.join("\n- ") + "\n");
  process.exit(1);
}
console.log("CATHOTech : configuration correcte.");
