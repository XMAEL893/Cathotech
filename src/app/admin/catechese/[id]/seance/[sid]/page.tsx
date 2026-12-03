import { VueAppel } from "@/components/catechese/VueAppel";

export default async function Appel({ params }: { params: Promise<{ id: string; sid: string }> }) {
  const { id, sid } = await params;
  return <VueAppel id={id} sid={sid} base="/admin/catechese" />;
}
