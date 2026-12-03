import { redirect } from "next/navigation";
import { exigerConnexion } from "@/lib/auth";
import { peutGererGroupe } from "@/lib/droits";
import { VueAppel } from "@/components/catechese/VueAppel";

export const metadata = { title: "Appel" };

export default async function AppelCatechiste({ params }: { params: Promise<{ id: string; sid: string }> }) {
  const { id, sid } = await params;
  const u = await exigerConnexion(`/catechese/groupe/${id}`);
  if (!(await peutGererGroupe(u, id))) redirect("/catechese");
  return (
    <main className="page">
      <VueAppel id={id} sid={sid} base="/catechese/groupe" />
    </main>
  );
}
