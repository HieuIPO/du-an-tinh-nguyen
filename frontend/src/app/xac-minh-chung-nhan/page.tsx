import { CertificateVerifier } from "@/components/certificate-verifier";

export default async function VerifyCertificatePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string | string[] }>;
}) {
  const params = await searchParams;
  const initialId = typeof params.id === "string" ? params.id : "";
  return (
    <main style={{ padding: "32px 16px" }}>
      <CertificateVerifier initialId={initialId} />
    </main>
  );
}
