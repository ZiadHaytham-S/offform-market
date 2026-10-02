import { AccountDashboard } from "@/components/account-dashboard";
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const params = await searchParams;
  return (
    <AccountDashboard
      tab={typeof params.tab === "string" ? params.tab : "overview"}
    />
  );
}
