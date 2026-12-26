import { Comparateur } from "@/components/comparer/Comparateur";
import { metaComparaison } from "@/lib/queries/comparaison";

export const generateMetadata = ({ searchParams }: PageProps<"/comparaison">) => metaComparaison(searchParams, false);

export default async function ComparerJoueursPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Comparateur sp={await searchParams} gk={false} />;
}
