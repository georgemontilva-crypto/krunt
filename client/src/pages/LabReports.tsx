import { FLAVORS, hasLabReport, LAB_REPORT_LINES, labLine, labReportFiles, type LabLine } from "@shared/const";
import { Check, Download, FlaskConical } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHead, Reveal } from "@/components/Bits";
import { LabReportModal } from "@/components/LabReport";
import { cn } from "@/lib/utils";

/**
 * Every certificate of analysis, hosted on the site. Deep link with
 * /lab-reports?line=flower&flavor=big-nasty to open one straight away.
 */
export default function LabReports() {
  const [open, setOpen] = useState<{ line: LabLine; flavor: string } | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const line = labLine(q.get("line") ?? "");
    const flavor = q.get("flavor") ?? "";
    if (line && hasLabReport(line, flavor)) setOpen({ line, flavor });
  }, []);

  const close = useCallback(() => setOpen(null), []);

  return (
    <>
      <PageHead kicker="Third-party tested" title="Lab Reports">
        <p className="mt-6 max-w-2xl text-lg text-smoke">
          Every batch goes to an independent, ISO-accredited lab before it hits a shelf. Pick your product and flavor to read the full certificate of analysis, or download the PDF.
        </p>
      </PageHead>

      <div className="bg-ink px-5 pb-24 md:px-8 md:pb-32">
        <div className="mx-auto max-w-7xl">
          {LAB_REPORT_LINES.map(line => (
            <section key={line.key} className="border-t-2 border-white/10 pt-12 md:pt-16 [&+section]:mt-16">
              <Reveal>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="label text-[var(--flavor)]">{line.sample}</p>
                    <h2 className="font-display mt-1 text-6xl md:text-7xl">{line.title}</h2>
                    <p className="mt-2 text-smoke">
                      Tested by <span className="text-paper">{line.lab}</span> · {line.labNote} · Completed {line.completed}
                    </p>
                  </div>
                  <ul className="flex max-w-md flex-wrap gap-x-4 gap-y-1">
                    {line.tests.map(t => (
                      <li key={t} className="flex items-center gap-1.5 text-sm text-paper/85">
                        <Check className="h-4 w-4 text-[var(--flavor)]" strokeWidth={3} /> {t}
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>

              <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {FLAVORS.map((f, i) => {
                  const ready = hasLabReport(line, f.key);
                  return (
                    <Reveal key={f.key} delay={(i % 3) * 0.06}>
                      <div
                        className={cn(
                          "group relative flex h-full flex-col border-2 bg-black/40 p-5 transition",
                          ready ? "hover:-translate-y-1" : "opacity-55"
                        )}
                        style={{ borderColor: ready ? f.color : "rgba(255,255,255,0.12)" }}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-display text-4xl" style={{ color: ready ? f.color : undefined }}>
                            {f.name}
                          </h3>
                          <FlaskConical className="h-6 w-6 shrink-0" style={{ color: ready ? f.color : undefined }} />
                        </div>
                        <p className="label mt-1 text-[0.65rem] text-smoke">{ready ? `Certificate of analysis · ${line.pages} pages` : "Report coming soon"}</p>

                        <div className="mt-auto flex gap-2 pt-6">
                          {ready ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setOpen({ line, flavor: f.key })}
                                className="label flex-1 border-2 px-3 py-3 text-[0.7rem] text-black transition hover:brightness-110"
                                style={{ borderColor: f.color, background: f.color }}
                              >
                                View report →
                              </button>
                              <a
                                href={labReportFiles(line, f.key).pdf}
                                download={`Krunkd-${line.key}-${f.key}-COA.pdf`}
                                className="flex w-12 items-center justify-center border-2 border-paper/30 hover:border-paper"
                                aria-label={`Download ${f.name} ${line.title} lab report PDF`}
                              >
                                <Download className="h-5 w-5" />
                              </a>
                            </>
                          ) : (
                            <span className="label flex-1 border-2 border-white/10 px-3 py-3 text-center text-[0.7rem] text-smoke">Coming soon</span>
                          )}
                        </div>
                      </div>
                    </Reveal>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>

      <LabReportModal
        line={open?.line ?? null}
        flavor={open?.flavor ?? ""}
        onFlavor={key => setOpen(o => (o ? { ...o, flavor: key } : o))}
        onClose={close}
      />
    </>
  );
}
