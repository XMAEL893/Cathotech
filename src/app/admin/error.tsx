"use client";

import { ErreurPage } from "@/components/ErreurPage";

export default function Erreur({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErreurPage error={error} reset={reset} accueil="/admin" />;
}
