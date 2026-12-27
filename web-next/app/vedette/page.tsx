import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { titrePage } from "@/lib/fiche-meta";
import { getVedettes } from "@/lib/queries/vedettes";

export const generateMetadata = (): Promise<Metadata> => titrePage((t) => t.vedette.title, "/vedette");

/** Adresse fixe du dernier numéro. */
export default async function DerniereVedettePage() {
  const [derniere] = (await getVedettes(1)) ?? [];
  if (!derniere) notFound();
  redirect(`/vedette/${derniere.numero}`);
}
