import { Comparateur } from "@/components/comparer/Comparateur";

export default async function ComparerGardiensPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Comparateur sp={await searchParams} gk={true} />;
}
