import {
  flavorByKey,
  FLAVORS,
  hasLabReport,
  labLineForProduct,
  labReportFiles,
  PRODUCT_KINDS,
  SEED_PRODUCTS,
} from "./const";

/**
 * Lab reports as the site shows them: the certificates that ship with the site
 * (LAB_REPORT_LINES + client/public/coa) with the admin's changes on top.
 */
export type PublicLabReport = {
  productSlug: string;
  flavorKey: string;
  title: string;
  lab: string;
  batch: string;
  testedOn: string;
  pdfUrl: string;
  fileName: string;
  /** Page images to show instead of rendering the PDF (built-in reports only). */
  pages: string[] | null;
  source: "built-in" | "uploaded";
};

/** One admin row from lab_reports, without the file bytes. */
export type LabReportOverride = {
  id: number;
  productSlug: string;
  flavorKey: string;
  hidden: boolean;
  title: string | null;
  lab: string | null;
  batch: string | null;
  testedOn: string | null;
  fileName: string | null;
  sizeBytes: number | null;
  hasFile: boolean;
  updatedAt: Date;
};

export const LAB_REPORT_MAX_BYTES = 15 * 1024 * 1024;

export function productName(slug: string): string {
  return SEED_PRODUCTS.find(p => p.slug === slug)?.shortName ?? slug;
}

/** The report that ships with the site for this product and flavour, if any. */
export function builtInLabReport(productSlug: string, flavorKey: string): PublicLabReport | null {
  const line = labLineForProduct(productSlug);
  if (!line || !hasLabReport(line, flavorKey)) return null;
  const files = labReportFiles(line, flavorKey);
  return {
    productSlug,
    flavorKey,
    title: `Certificate of Analysis · ${line.sample}`,
    lab: line.lab,
    batch: line.batch,
    testedOn: line.completed,
    pdfUrl: files.pdf,
    // Pre-roll and flower PDFs download under the flavour's own name ("Big Nasty.pdf").
    fileName:
      line.key === "preroll" || line.key === "flower"
        ? `${flavorByKey(flavorKey).name}.pdf`
        : `Krunkd-${productSlug}-${flavorKey}-COA.pdf`,
    pages: files.pages,
    source: "built-in",
  };
}

export function uploadedPdfUrl(o: Pick<LabReportOverride, "id" | "fileName" | "updatedAt">): string {
  const name = encodeURIComponent(o.fileName || "lab-report.pdf");
  return `/api/lab-reports/${o.id}/${name}?v=${new Date(o.updatedAt).getTime()}`;
}

/** What the site shows for one product × flavour once the admin's changes apply. */
export function resolveLabReport(
  productSlug: string,
  flavorKey: string,
  override?: LabReportOverride
): PublicLabReport | null {
  const base = builtInLabReport(productSlug, flavorKey);
  if (!override) return base;
  if (override.hidden) return null;
  if (!override.hasFile && !base) return null;

  const pick = (v: string | null, fallback: string) => (v !== null ? v : fallback);
  const uploaded = override.hasFile;
  return {
    productSlug,
    flavorKey,
    title: pick(override.title, base?.title ?? "Certificate of Analysis"),
    lab: pick(override.lab, base?.lab ?? ""),
    batch: pick(override.batch, base?.batch ?? ""),
    testedOn: pick(override.testedOn, base?.testedOn ?? ""),
    pdfUrl: uploaded ? uploadedPdfUrl(override) : base!.pdfUrl,
    fileName: uploaded ? override.fileName || "lab-report.pdf" : base!.fileName,
    pages: uploaded ? null : base!.pages,
    source: uploaded ? "uploaded" : "built-in",
  };
}

export const labKey = (productSlug: string, flavorKey: string) => `${productSlug}:${flavorKey}`;

/** Every product × flavour that has a report on the site. */
export function resolveAllLabReports(overrides: LabReportOverride[]): PublicLabReport[] {
  const byKey = new Map(overrides.map(o => [labKey(o.productSlug, o.flavorKey), o]));
  const out: PublicLabReport[] = [];
  for (const slug of PRODUCT_KINDS) {
    for (const f of FLAVORS) {
      const r = resolveLabReport(slug, f.key, byKey.get(labKey(slug, f.key)));
      if (r) out.push(r);
    }
  }
  return out;
}
