import { Catalogue, type CatalogParams } from "@/components/catalogue";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const params: CatalogParams = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [
      key,
      Array.isArray(value) ? value[0] : value,
    ]),
  );
  return <Catalogue key={JSON.stringify(params)} initial={params} />;
}
