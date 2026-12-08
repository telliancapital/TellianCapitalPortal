import RenewActivationForm from "@/components/RenewActivationForm";

export default async function RenewActivationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  return <RenewActivationForm token={Array.isArray(token) ? token[0] : token} />;
}
