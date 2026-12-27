import { query } from "@/lib/db";
import { lireSujet, type Sujet } from "@/lib/vedette";

export type Vedette = { numero: number; joueur_id: number; joueur: string; sujet: Sujet; publiee: number };

/** Les numéros publiés, le dernier d'abord. Undefined tant que le PC n'a pas
 *  créé la table (étape Matchs, etl/load/load_matchs.py). */
export async function getVedettes(limite: number): Promise<Vedette[] | undefined> {
  const [{ pret }] = await query<{ pret: boolean }>`SELECT to_regclass('public.vedettes') IS NOT NULL AS pret`;
  if (!pret) return undefined;
  const rows = await query<Omit<Vedette, "sujet"> & { sujet: string }>`
    SELECT v.numero, v.joueur_id, j.nom_complet AS joueur, v.sujet, (EXTRACT(EPOCH FROM v.publiee_le) * 1000)::float8 AS publiee
    FROM public.vedettes v JOIN public.dim_joueurs j ON j.joueur_id = v.joueur_id
    ORDER BY v.numero DESC LIMIT ${limite}::int
  `;
  return rows.map((v) => ({ ...v, sujet: lireSujet(v.sujet) ?? "profil" }));
}

export async function ajouterVedette(joueur: number, sujet: Sujet) {
  await query`INSERT INTO public.vedettes (joueur_id, sujet) VALUES (${String(joueur)}::text, ${sujet}::text)`;
}

export async function retirerVedette(numero: number) {
  await query`DELETE FROM public.vedettes WHERE numero = ${numero}::int`;
}
