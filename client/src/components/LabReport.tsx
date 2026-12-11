import { flavorByKey, FLAVORS, hasLabReport, labReportFiles, type LabLine } from "@shared/const";
import { AnimatePresence, motion } from "motion/react";
import { Check, Download, ExternalLink, FlaskConical, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Full-screen reader for one certificate of analysis. Shows the report pages
 * as images (PDFs don't render inside a page on most phones) with the original
 * PDF one tap away. Flavour chips switch between the line's reports.
 */
export function LabReportModal({
  line,
  flavor,
  onFlavor,
  onClose,
}: {
  line: LabLine | null;
  flavor: string;
  onFlavor?: (key: string) => void;
  onClose: () => void;
}) {
  const open = Boolean(line && hasLabReport(line, flavor));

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
      {open && line && (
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
            aria-label={`Lab report, ${flavorByKey(flavor).name}`}
            className="wall mx-auto flex h-full w-full max-w-4xl flex-col border-x-0 border-[var(--flavor)] md:my-6 md:h-[calc(100%-3rem)] md:border-4"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            onClick={e => e.stopPropagation()}
          >
            <ReportHeader line={line} flavor={flavor} onFlavor={onFlavor} onClose={onClose} />
            <ReportPages line={line} flavor={flavor} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ReportHeader({ line, flavor, onFlavor, onClose }: { line: LabLine; flavor: string; onFlavor?: (key: string) => void; onClose: () => void }) {
  const f = flavorByKey(flavor);
  const { pdf } = labReportFiles(line, flavor);
  return (
    <div className="border-b border-white/10 px-4 py-4 md:px-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="label flex items-center gap-2 text-[var(--flavor)]">
            <FlaskConical className="h-4 w-4" /> Lab report · {line.title}
          </p>
          <h2 className="font-display mt-1 text-4xl md:text-5xl" style={{ color: f.color }}>
            {f.name}
          </h2>
          <p className="mt-1 text-sm text-smoke">
            {line.lab} · {line.sample} · Completed {line.completed}
          </p>
        </div>
        <button type="button" onClick={onClose} className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-paper/30 hover:border-[var(--flavor)]" aria-label="Close lab report">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a href={pdf} download={`Krunkd-${line.key}-${flavor}-COA.pdf`} className="label flex items-center gap-2 border-2 border-[var(--flavor)] bg-[var(--flavor)] px-3 py-2 text-[0.65rem] text-black">
          <Download className="h-4 w-4" /> Download PDF
        </a>
        <a href={pdf} target="_blank" rel="noopener" className="label flex items-center gap-2 border-2 border-paper/30 px-3 py-2 text-[0.65rem] hover:border-[var(--flavor)]">
          <ExternalLink className="h-4 w-4" /> Open PDF
        </a>
        <ul className="ml-auto hidden flex-wrap gap-x-3 gap-y-1 md:flex">
          {line.tests.map(t => (
            <li key={t} className="flex items-center gap-1 text-xs text-paper/80">
              <Check className="h-3.5 w-3.5 text-[var(--flavor)]" strokeWidth={3} /> {t}
            </li>
          ))}
        </ul>
      </div>

      {onFlavor && line.flavors.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Flavor">
          {FLAVORS.filter(fl => hasLabReport(line, fl.key)).map(fl => (
            <button
              key={fl.key}
              type="button"
              role="tab"
              aria-selected={fl.key === flavor}
              onClick={() => onFlavor(fl.key)}
              className={cn("label border-2 px-2.5 py-1.5 text-[0.6rem] transition", fl.key === flavor ? "text-black" : "text-paper")}
              style={{ borderColor: fl.color, background: fl.key === flavor ? fl.color : undefined }}
            >
              {fl.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ReportPages({ line, flavor }: { line: LabLine; flavor: string }) {
  const { pages } = labReportFiles(line, flavor);
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  return (
    <div className="flex-1 overflow-y-auto overscroll-contain bg-black/40 px-3 py-4 md:px-6 md:py-6">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        {pages.map((src, i) => (
          <figure key={src} className="relative">
            <div className={cn("relative w-full bg-white", !loaded[src] && "animate-pulse bg-white/10")} style={{ aspectRatio: "1275 / 1650" }}>
              <img
                src={src}
                alt={`${flavorByKey(flavor).name} certificate of analysis, page ${i + 1} of ${pages.length}`}
                loading={i === 0 ? "eager" : "lazy"}
                decoding="async"
                onLoad={() => setLoaded(l => ({ ...l, [src]: true }))}
                className="absolute inset-0 h-full w-full object-contain"
              />
            </div>
            <figcaption className="label mt-2 text-center text-[0.6rem] text-smoke">
              Page {i + 1} of {pages.length}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
