import Link from "next/link";
import { exigerRole, ROLES_GESTION } from "@/lib/auth";
import { getParametres } from "@/lib/db";
import { sacrementParSlug } from "@/lib/format";
import { FormActe } from "@/components/FormActe";
import { Message } from "@/components/Message";

export default async function NouvelActe({ searchParams }: { searchParams: Promise<{ registre?: string; erreur?: string; nom?: string; prenoms?: string; dateNaissance?: string; conjointNom?: string; conjointPrenoms?: string; dateCelebration?: string; celebrant?: string; dateDeces?: string; lien?: string }> }) {
  await exigerRole(ROLES_GESTION);
  const sp = await searchParams;
  const s = sacrementParSlug(sp.registre);
  const p = await getParametres();
  return (
    <>
      <Link href={`/admin/sacrements?registre=${s.slug}`}>← Registre des {s.registre.toLowerCase()}</Link>
      <h1>Nouvel acte de {s.libelle.toLowerCase()}</h1>
      <Message erreur={sp.erreur} />
      <section className="carte" style={{ maxWidth: 820 }}>
        <p className="muted petit">Le numéro est attribué automatiquement (ex. {s.prefixe}-{new Date().getFullYear()}-0001).</p>
        <FormActe type={s.type} lieuParDefaut={p.nomParoisse.startsWith("[") ? "" : p.nomParoisse} prerempli={sp} />
      </section>
    </>
  );
}
