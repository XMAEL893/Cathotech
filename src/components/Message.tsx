export function Message({ ok, erreur }: { ok?: string; erreur?: string }) {
  if (erreur) return <p className="alerte alerte-erreur" role="alert">{erreur}</p>;
  if (ok) return <p className="alerte alerte-ok" role="status">{ok}</p>;
  return null;
}
