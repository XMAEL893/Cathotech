import Link from "next/link";
import { getParametres } from "@/lib/db";
import { gardeSecretariat } from "@/lib/garde";
import { RUBRIQUES_ADMIN } from "@/lib/espaces";
import { seDeconnecter } from "@/app/actions/auth";
import { MenuAdmin, type Rubrique } from "@/components/MenuAdmin";
import { Croix } from "@/components/Icones";

export const metadata = { title: "Espace secrétariat" };
export const dynamic = "force-dynamic";

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const u = await gardeSecretariat();
  const p = await getParametres();
  const gestion = u.rolesReels.some((r) => r === "ADMIN" || r === "SECRETARIAT");
  const limite = u.accesLimite;
  const rubriques: Rubrique[] = [
    ...RUBRIQUES_ADMIN.map((r) => ({ ...r, liens: limite ? r.liens.filter((l) => l.href !== "/admin" && u.espaces.includes(l.href)) : r.liens })).filter((r) => r.liens.length),
    { titre: "Réglages", liens: [
      ...(gestion ? [{ href: "/admin/parametres", libelle: "Paramètres" }, { href: "/admin/sauvegarde", libelle: "Sauvegarde des données" }] : []),
      { href: "/admin/compte", libelle: "Mon compte" },
    ] },
  ];
  return (
    <div className="admin">
      <nav className="admin-menu" aria-label="Menu du secrétariat">
        <Link href="/" className="marque" style={{ padding: "0 8px 16px", minHeight: 0 }}>
          <Croix />
          <span>
            <strong style={{ display: "block", fontSize: 16 }}>{limite ? `${u.prenoms} ${u.nom}` : "CATHOTech"}</strong>
            <span style={{ fontSize: 12 }}>{p.nomParoisse}</span>
          </span>
        </Link>
        <MenuAdmin
          rubriques={rubriques}
          pied={
            <>
              <Link href="/">Voir l&apos;application</Link>
              <form action={seDeconnecter}><button type="submit">Se déconnecter</button></form>
            </>
          }
        />
      </nav>
      <main className="admin-contenu">{children}</main>
    </div>
  );
}
