import { Comparateur } from "@/components/comparer/Comparateur";
import { metaComparaison } from "@/lib/queries/comparaison";

export const generateMetadata = ({ searchParams }: PageProps<"/comparaison-gk">) => metaComparaison(searchParams, true);

export default async function ComparerGardiensPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Comparateur sp={await searchParams} gk={true} />;
}
