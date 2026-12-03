import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { assertCaseAccess } from "@/app/actions/cases";
import { PrintButton } from "@/components/PrintButton";
import { getAppBaseUrl } from "@/lib/settings";

export default async function LabelPage({
  params,
}: {
  params: Promise<{ caseNumber: string; evidenceNumber: string }>;
}) {
  const { caseNumber, evidenceNumber } = await params;
  const decodedCase = decodeURIComponent(caseNumber);
  const decodedEvd = decodeURIComponent(evidenceNumber);
  const access = await assertCaseAccess(decodedCase);
  if (!access || !access.isLab) notFound();
  const evidence = access.case.evidence.find((e) => e.evidenceNumber === decodedEvd);
  if (!evidence) notFound();

  const baseUrl = await getAppBaseUrl();
  const url = `${baseUrl.replace(/\/$/, "")}/evidence/${encodeURIComponent(decodedEvd)}`;
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 240 });

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <Link href={`/evidence/${decodedEvd}`} className="text-sm text-teal-800 underline">
          ← Back to evidence
        </Link>
        <PrintButton label="Print label" />
      </div>
      <div className="rounded border-2 border-slate-900 bg-white p-6 text-center">
        <p className="font-display text-xl tracking-wide">{decodedCase}</p>
        <p className="mt-1 font-mono text-lg">{decodedEvd}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt={`Barcode for ${url}`} className="mx-auto mt-4 h-40 w-40" />
        <p className="mt-3 break-all font-mono text-xs text-slate-600">{url}</p>
      </div>
    </div>
  );
}
