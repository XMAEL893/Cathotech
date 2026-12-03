import { VueGroupe } from "@/components/catechese/VueGroupe";

export default async function Groupe({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string; modifier?: string }> }) {
  return <VueGroupe id={(await params).id} sp={await searchParams} base="/admin/catechese" equipe />;
}
