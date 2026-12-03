"use client";
import { useEffect, useState } from "react";

type Etat = "chargement" | "non-supporte" | "ios" | "bloque" | "inactif" | "actif" | "erreur";

function cleEnOctets(base64: string) {
  const b = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
}

/** Permet à un paroissien de recevoir les annonces de la paroisse sur son téléphone ou son ordinateur. */
export function BoutonNotifications() {
  const [etat, setEtat] = useState<Etat>("chargement");

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const installee = window.matchMedia("(display-mode: standalone)").matches;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return setEtat(ios && !installee ? "ios" : "non-supporte");
      }
      if (Notification.permission === "denied") return setEtat("bloque");
      const reg = await navigator.serviceWorker.getRegistration();
      const abo = await reg?.pushManager.getSubscription();
      // Rattache l'appareil au compte si la personne s'est connectée depuis.
      if (abo) fetch("/api/push/abonnement", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(abo) }).catch(() => {});
      setEtat(abo ? "actif" : "inactif");
    })().catch(() => setEtat("non-supporte"));
  }, []);

  async function activer() {
    setEtat("chargement");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setEtat(permission === "denied" ? "bloque" : "inactif");
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;
      const { cle } = await (await fetch("/api/push/abonnement")).json();
      const abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cleEnOctets(cle) });
      const r = await fetch("/api/push/abonnement", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(abo) });
      setEtat(r.ok ? "actif" : "erreur");
    } catch {
      setEtat("erreur");
    }
  }

  async function desactiver() {
    setEtat("chargement");
    const reg = await navigator.serviceWorker.getRegistration();
    const abo = await reg?.pushManager.getSubscription();
    if (abo) {
      await fetch("/api/push/abonnement", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: abo.endpoint }) });
      await abo.unsubscribe();
    }
    setEtat("inactif");
  }

  if (etat === "chargement") return <p className="muted petit">…</p>;
  if (etat === "actif")
    return (
      <div className="rangee">
        <span className="pill pill-ok">Notifications activées sur cet appareil</span>
        <button className="btn btn-petit btn-second" type="button" onClick={desactiver}>Désactiver</button>
      </div>
    );
  if (etat === "ios") return <p className="muted petit">Sur iPhone, installez d&apos;abord l&apos;application (Partager → « Sur l&apos;écran d&apos;accueil »), puis ouvrez-la pour activer les notifications.</p>;
  if (etat === "non-supporte") return <p className="muted petit">Ce navigateur ne permet pas les notifications. Essayez avec Chrome.</p>;
  if (etat === "bloque") return <p className="muted petit">Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du navigateur (icône à gauche de l&apos;adresse).</p>;
  return (
    <div className="pile" style={{ gap: 6 }}>
      <button className="btn" type="button" onClick={activer} style={{ alignSelf: "flex-start" }}>Recevoir les annonces sur ce téléphone</button>
      {etat === "erreur" && <span className="petit" style={{ color: "var(--rouge, #a12)" }}>L&apos;activation n&apos;a pas abouti. Réessayez.</span>}
    </div>
  );
}
