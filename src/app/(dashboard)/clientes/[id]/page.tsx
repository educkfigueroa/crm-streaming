import { notFound } from "next/navigation";
import { getClientDetail } from "@/lib/actions/sales";
import { ClientDetailView } from "@/components/clientes/ClientDetailView";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await getClientDetail(id);
  if (!client) notFound();
  return <ClientDetailView client={client} />;
}
