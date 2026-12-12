import { flavorByKey, labLineForProduct } from "@shared/const";
import { productName, resolveAllLabReports, type PublicLabReport } from "@shared/labReports";
import { AnimatePresence, motion } from "motion/react";
import { Check, Download, ExternalLink, FlaskConical, X } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

const PdfPages = lazy(() => import("./PdfPages"));

const BUILT_IN = resolveAllLabReports([]);

/**
 * Every report the site shows, built-in ones merged with the admin's uploads.
 * Until the server answers (or if it can't), the built-in reports are used.
 */
export function useLabReports(): PublicLabReport[] {
  const q = trpc.labReports.list.useQuery(undefined, { staleTime: 5 * 60_000, retry: 1 });
  return q.data ?? BUILT_IN;
}

export function findLabReport(all: PublicLabReport[], productSlug: string, flavorKey: string) {
  return all.find(r => r.productSlug === productSlug && r.flavorKey === flavorKey) ?? null;
}

/** Link that downloads the PDF instead of opening it. */
export function downloadHref(r: PublicLabReport) {
  return r.source === "uploaded" ? `${r.pdfUrl}&download=1` : r.pdfUrl;
}

/**
 * Full-screen reader for one certificate of analysis: the pages right in the
 * site (pre-rendered images, or the PDF drawn with pdf.js), with the original
 * PDF one tap away. Chips switch to the same product's other flavours.
 */
export function LabReportModal({
  report,
  siblings = [],
  onSelect,
  onClose,
}: {
  report: PublicLabReport | null;
  siblings?: PublicLabReport[];
  onSelect?: (r: PublicLabReport) => void;
  onClose: () => void;
}) {
  const open = Boolean(report);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {report && (
        <motion.div
          className="fixed inset-0 z-[120] flex flex-col bg-black/85 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`Lab report, ${flavorByKey(report.flavorKey).name}`}
            className="wall mx-auto flex h-full w-full max-w-4xl flex-col border-[var(--flavor)] md:my-6 md:h-[calc(100%-3rem)] md:border-4"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            onClick={e => e.stopPropagation()}
          >
            <ReportHeader report={report} siblings={siblings} onSelect={onSelect} onClose={onClose} />
            <ReportPages report={report} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ReportHeader({
  report,
  siblings,
  onSelect,
  onClose,
}: {
  report: PublicLabReport;
  siblings: PublicLabReport[];
  onSelect?: (r: PublicLabReport) => void;
  onClose: () => void;
}) {
  const f = flavorByKey(report.flavorKey);
  const meta = [report.lab, report.batch && `Batch ${report.batch}`, report.testedOn && `Tested ${report.testedOn}`].filter(Boolean);
  const tests = report.source === "built-in" ? labLineForProduct(report.productSlug)?.tests ?? [] : [];
  return (
    <div className="border-b border-white/10 px-4 py-4 md:px-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="label flex items-center gap-2 text-[var(--flavor)]">
            <FlaskConical className="h-4 w-4" /> Lab report · {productName(report.productSlug)}
          </p>
          <h2 className="font-display mt-1 text-4xl md:text-5xl" style={{ color: f.color }}>
            {f.name}
          </h2>
          <p className="mt-1 text-sm text-smoke">{[report.title, ...meta].join(" · ")}</p>
        </div>
        <button type="button" onClick={onClose} className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-paper/30 hover:border-[var(--flavor)]" aria-label="Close lab report">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a href={downloadHref(report)} download={report.fileName} className="label flex items-center gap-2 border-2 border-[var(--flavor)] bg-[var(--flavor)] px-3 py-2 text-[0.65rem] text-black">
          <Download className="h-4 w-4" /> Download PDF
        </a>
        <a href={report.pdfUrl} target="_blank" rel="noopener" className="label flex items-center gap-2 border-2 border-paper/30 px-3 py-2 text-[0.65rem] hover:border-[var(--flavor)]">
          <ExternalLink className="h-4 w-4" /> Open PDF
        </a>
        {tests.length > 0 && (
          <ul className="ml-auto hidden flex-wrap gap-x-3 gap-y-1 md:flex">
            {tests.map(t => (
              <li key={t} className="flex items-center gap-1 text-xs text-paper/80">
                <Check className="h-3.5 w-3.5 text-[var(--flavor)]" strokeWidth={3} /> {t}
              </li>
            ))}
          </ul>
        )}
      </div>

      {onSelect && siblings.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Flavor">
          {siblings.map(s => {
            const fl = flavorByKey(s.flavorKey);
            const on = s.flavorKey === report.flavorKey;
            return (
              <button
                key={s.flavorKey}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => onSelect(s)}
                className={cn("label border-2 px-2.5 py-1.5 text-[0.6rem] transition", on ? "text-black" : "text-paper")}
                style={{ borderColor: fl.color, background: on ? fl.color : undefined }}
              >
                {fl.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ReportPages({ report }: { report: PublicLabReport }) {
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const name = `${flavorByKey(report.flavorKey).name} certificate of analysis`;
  return (
    <div className="flex-1 overflow-y-auto overscroll-contain bg-black/40 px-3 py-4 md:px-6 md:py-6">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        {report.pages ? (
          report.pages.map((src, i, all) => (
            <figure key={src}>
              <div className={cn("relative w-full bg-white", !loaded[src] && "animate-pulse bg-white/10")} style={{ aspectRatio: "1275 / 1650" }}>
                <img
                  src={src}
                  alt={`${name}, page ${i + 1} of ${all.length}`}
                  loading={i === 0 ? "eager" : "lazy"}
                  decoding="async"
                  onLoad={() => setLoaded(l => ({ ...l, [src]: true }))}
                  className="absolute inset-0 h-full w-full object-contain"
                />
              </div>
              <figcaption className="label mt-2 text-center text-[0.6rem] text-smoke">
                Page {i + 1} of {all.length}
              </figcaption>
            </figure>
          ))
        ) : (
          <Suspense fallback={<div className="w-full animate-pulse bg-white/10" style={{ aspectRatio: "8.5 / 11" }} />}>
            <PdfPages key={report.pdfUrl} url={report.pdfUrl} alt={name} />
          </Suspense>
        )}
      </div>
    </div>
  );
}
