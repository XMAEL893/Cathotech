import webpush from "web-push";
import { db, getParametres } from "@/lib/db";

/* ---------------- Notifications sur téléphone (web push, gratuites) ---------------- */

/** Clés VAPID : variables d'environnement si présentes, sinon créées une fois et gardées en base. */
export async function clesVapid() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  }
  const p = await getParametres();
  if (p.vapidPublic && p.vapidPrivate) return { publicKey: p.vapidPublic, privateKey: p.vapidPrivate };
  const k = webpush.generateVAPIDKeys();
  // updateMany + condition : si deux requêtes arrivent en même temps, une seule paire est gardée.
  await db.parametres.updateMany({ where: { id: 1, vapidPublic: null }, data: { vapidPublic: k.publicKey, vapidPrivate: k.privateKey } });
  const q = await getParametres();
  return { publicKey: q.vapidPublic!, privateKey: q.vapidPrivate! };
}

export type Message = { titre: string; corps: string; url?: string };

export async function envoyerPush(abonnements: { id: string; endpoint: string; p256dh: string; auth: string }[], m: Message) {
  if (!abonnements.length) return 0;
  const { publicKey, privateKey } = await clesVapid();
  const contact = process.env.APP_URL?.startsWith("https://") ? process.env.APP_URL : "mailto:contact@cathotech.app";
  const charge = JSON.stringify({ titre: m.titre, corps: m.corps.slice(0, 300), url: m.url ?? "/" });
  const res = await Promise.allSettled(
    abonnements.map((a) =>
      webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, charge, {
        vapidDetails: { subject: contact, publicKey, privateKey },
        TTL: 60 * 60 * 24 * 3,
      }),
    ),
  );
  // Appareils désinscrits ou expirés : on les retire.
  const perimes = abonnements.filter((_, i) => {
    const r = res[i];
    return r.status === "rejected" && [404, 410].includes((r.reason as { statusCode?: number })?.statusCode ?? 0);
  });
  if (perimes.length) await db.abonnementPush.deleteMany({ where: { id: { in: perimes.map((a) => a.id) } } });
  return res.filter((r) => r.status === "fulfilled").length;
}

/** Prévenir une personne (réservation confirmée, etc.). Ne bloque jamais l'action en cas d'échec. */
export async function notifierUtilisateur(utilisateurId: string | null | undefined, m: Message) {
  if (!utilisateurId) return;
  try {
    const abos = await db.abonnementPush.findMany({ where: { utilisateurId } });
    await envoyerPush(abos, m);
  } catch (e) {
    console.error("Notification non envoyée", e);
  }
}

/* ---------------- SMS (Orange SMS API Côte d'Ivoire, payant) ---------------- */

export const smsConfigure = () => !!(process.env.ORANGE_SMS_CLIENT_ID && process.env.ORANGE_SMS_CLIENT_SECRET && process.env.ORANGE_SMS_EXPEDITEUR);

/** Numéro ivoirien au format international : 0707070707 → +2250707070707. */
export function numeroInternational(t: string | null | undefined) {
  const n = (t ?? "").replace(/[^\d+]/g, "");
  if (/^\+225\d{10}$/.test(n)) return n;
  if (/^00225\d{10}$/.test(n)) return "+" + n.slice(2);
  if (/^225\d{10}$/.test(n)) return "+" + n;
  if (/^\d{10}$/.test(n)) return "+225" + n;
  return null;
}

async function jetonOrange() {
  const basic = Buffer.from(`${process.env.ORANGE_SMS_CLIENT_ID}:${process.env.ORANGE_SMS_CLIENT_SECRET}`).toString("base64");
  const r = await fetch("https://api.orange.com/oauth/v3/token", {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: "grant_type=client_credentials",
  });
  if (!r.ok) throw new Error(`Orange : connexion refusée (${r.status})`);
  return ((await r.json()) as { access_token: string }).access_token;
}

/** Envoie un SMS à chaque numéro. Sans configuration, rien ne part (mode simulation). */
export async function envoyerSms(numeros: string[], texte: string) {
  const liste = Array.from(new Set(numeros.map(numeroInternational).filter((n): n is string => !!n)));
  if (!smsConfigure()) return { destinataires: liste.length, reussis: 0, simulation: true };
  const expediteur = numeroInternational(process.env.ORANGE_SMS_EXPEDITEUR) ?? process.env.ORANGE_SMS_EXPEDITEUR!;
  const jeton = await jetonOrange();
  const url = `https://api.orange.com/smsmessaging/v1/outbound/${encodeURIComponent(`tel:${expediteur}`)}/requests`;
  let reussis = 0;
  // Par paquets de 10 pour ne pas dépasser les limites de l'API.
  for (let i = 0; i < liste.length; i += 10) {
    const res = await Promise.allSettled(
      liste.slice(i, i + 10).map((n) =>
        fetch(url, {
          method: "POST",
          headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            outboundSMSMessageRequest: {
              address: `tel:${n}`,
              senderAddress: `tel:${expediteur}`,
              ...(process.env.ORANGE_SMS_NOM ? { senderName: process.env.ORANGE_SMS_NOM } : {}),
              outboundSMSTextMessage: { message: texte },
            },
          }),
        }).then((r) => {
          if (!r.ok) throw new Error(String(r.status));
        }),
      ),
    );
    reussis += res.filter((r) => r.status === "fulfilled").length;
  }
  return { destinataires: liste.length, reussis, simulation: false };
}

/* ---------------- Destinataires ---------------- */

export type Public = { libelle: string; utilisateurs: string[] | null; telephones: string[] };

/** « TOUS », « CEB:<id> » ou « MVT:<id> ». utilisateurs = null signifie tous les appareils abonnés. */
export async function destinataires(cible: string): Promise<Public> {
  if (cible.startsWith("CEB:")) {
    const ceb = await db.ceb.findUnique({
      where: { id: cible.slice(4) },
      include: { membres: { select: { id: true, telephone: true } }, familles: { select: { telephone: true, membres: { select: { telephone: true } } } } },
    });
    if (!ceb) return { libelle: "?", utilisateurs: [], telephones: [] };
    return {
      libelle: ceb.nom,
      utilisateurs: ceb.membres.map((m) => m.id),
      telephones: [...ceb.membres.map((m) => m.telephone), ...ceb.familles.flatMap((f) => [f.telephone, ...f.membres.map((m) => m.telephone)])].filter((t): t is string => !!t),
    };
  }
  if (cible.startsWith("MVT:")) {
    const m = await db.mouvement.findUnique({ where: { id: cible.slice(4) }, include: { membres: { where: { actif: true, enAttente: false } } } });
    if (!m) return { libelle: "?", utilisateurs: [], telephones: [] };
    return {
      libelle: m.nom,
      utilisateurs: m.membres.map((x) => x.utilisateurId).filter((x): x is string => !!x),
      telephones: m.membres.map((x) => x.telephone).filter((t): t is string => !!t),
    };
  }
  const [us, fam, par] = await Promise.all([
    db.utilisateur.findMany({ select: { telephone: true } }),
    db.famille.findMany({ select: { telephone: true } }),
    db.paroissien.findMany({ select: { telephone: true } }),
  ]);
  return { libelle: "Toute la paroisse", utilisateurs: null, telephones: [...us, ...fam, ...par].map((x) => x.telephone).filter((t): t is string => !!t) };
}
