import { NextResponse } from "next/server";
import { verifierTransaction } from "@/lib/paiement";

// CinetPay appelle cette adresse après chaque paiement.
// On ne fait pas confiance au contenu reçu : on revérifie la transaction auprès de CinetPay.
export async function POST(req: Request) {
  let transactionId = "";
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const j = await req.json().catch(() => ({}));
    transactionId = String(j.cpm_trans_id ?? "");
  } else {
    const f = await req.formData().catch(() => null);
    transactionId = String(f?.get("cpm_trans_id") ?? "");
  }
  if (transactionId) await verifierTransaction(transactionId);
  return NextResponse.json({ ok: true });
}

// CinetPay vérifie parfois que l'adresse répond
export async function GET() {
  return NextResponse.json({ ok: true });
}
