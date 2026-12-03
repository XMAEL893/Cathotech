import { redirect } from "next/navigation";
import { aUnRole, exigerConnexion, ROLES_EQUIPE } from "@/lib/auth";
import { peutGererGroupe } from "@/lib/droits";
import { VueGroupe } from "@/components/catechese/VueGroupe";

export const metadata = { title: "Mon groupe de catéchèse" };

export default async function GroupeCatechiste({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { id } = await params;
  const u = await exigerConnexion(`/catechese/groupe/${id}`);
  if (!(await peutGererGroupe(u, id))) redirect("/catechese");
  return (
    <main className="page">
      <VueGroupe id={id} sp={await searchParams} base="/catechese/groupe" equipe={aUnRole(u, ROLES_EQUIPE)} />
    </main>
  );
}
