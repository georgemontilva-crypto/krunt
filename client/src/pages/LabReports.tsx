import {
  FLAVORS,
  hasLabReport,
  labLine,
  labLineForProduct,
  labReportFiles,
  SEED_PRODUCTS,
  type LabLine,
} from "@shared/const";
import { Download, FlaskConical, Search, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearch } from "wouter";
import { PageHead, Reveal } from "@/components/Bits";
import { LabReportModal } from "@/components/LabReport";
import { packImage } from "@/lib/store";

/** Letters and digits only, so "PS270373-001", "ps270373001" and "#PS270373" all match. */
const normalize = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "");

type Row = {
  key: string;
  flavor: (typeof FLAVORS)[number];
  line: LabLine | undefined;
  ready: boolean;
};

type Group = { slug: string; name: string; netWeight: string; rows: Row[] };

/** One section per product, one row per flavour: every product shows up, reported or not. */
const GROUPS: Group[] = [...SEED_PRODUCTS]
  .sort((a, b) => a.sortOrder - b.sortOrder)
  .map(p => {
    const line = labLineForProduct(p.slug);
    return {
      slug: p.slug,
      name: p.shortName,
      netWeight: p.netWeight,
      rows: FLAVORS.map(f => ({
        key: `${p.slug}-${f.key}`,
        flavor: f,
        line,
        ready: Boolean(line && hasLabReport(line, f.key)),
      })),
    };
  });

/**
 * A row matches on its flavour or product name; otherwise on the batch or lab
 * of its report, so a batch number off the pack narrows the list to it.
 */
function filterGroups(query: string): Group[] {
  if (!query) return GROUPS;
  return GROUPS.map(g => {
    const byProduct = normalize(g.name).includes(query);
    const rows = g.rows.filter(r => {
      if (byProduct || normalize(r.flavor.name).includes(query)) return true;
      return r.ready && r.line ? normalize(`${r.line.batch} ${r.line.lab}`).includes(query) : false;
    });
    return { ...g, rows };
  }).filter(g => g.rows.length > 0);
}

/**
 * Every certificate of analysis, hosted on the site. /lab-reports?q=… pre-fills
 * the search; ?line=flower&flavor=big-nasty opens one report straight away.
 */
export default function LabReports() {
  const search = useSearch();
  const initial = new URLSearchParams(search).get("q") ?? "";
  const [query, setQuery] = useState(initial);
  useEffect(() => setQuery(initial), [initial]);

  const [open, setOpen] = useState<{ line: LabLine; flavor: string } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(search);
    const line = labLine(q.get("line") ?? "");
    const flavor = q.get("flavor") ?? "";
    if (line && hasLabReport(line, flavor)) setOpen({ line, flavor });
  }, [search]);
  const close = useCallback(() => setOpen(null), []);

  const q = normalize(query);
  const groups = useMemo(() => filterGroups(q), [q]);

  return (
    <>
      <PageHead kicker="Tested batch by batch" title="Lab Reports">
        <p className="mt-6 max-w-2xl text-lg text-smoke">
          Every product is third-party lab tested. Find your product, flavor or batch number below and open its certificate of analysis.
        </p>
      </PageHead>

      <div className="bg-ink px-5 pb-24 pt-10 md:px-8 md:pb-32">
        <div className="mx-auto max-w-7xl">
          <div className="relative max-w-xl">
            <label htmlFor="report-search" className="sr-only">
              Flavor, product or batch number
            </label>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-smoke" aria-hidden />
            <input
              id="report-search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Flavor, product or batch number"
              className="field !pl-12 !pr-12 text-lg"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-smoke hover:text-paper"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          <div className="mt-12" aria-live="polite">
            {groups.length === 0 ? (
              <div className="max-w-xl border-l-4 border-[var(--flavor)] pl-5">
                <p className="font-display text-4xl">No report matches "{query.trim()}"</p>
                <p className="mt-2 text-smoke">
                  Try the flavor name, or{" "}
                  <Link href="/contact" className="underline underline-offset-4 hover:text-paper">
                    ask us for the report
                  </Link>
                  .
                </p>
              </div>
            ) : (
              <div className="space-y-16">
                {groups.map(group => (
                  <section key={group.slug}>
                    <Reveal y={24}>
                      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-b-2 border-white/15 pb-3">
                        <h2 className="font-display text-5xl md:text-7xl">{group.name}</h2>
                        <p className="label pb-2 text-[0.65rem] text-smoke">{group.netWeight}</p>
                      </div>
                    </Reveal>
                    <ul>
                      {group.rows.map(row => (
                        <ReportRow key={row.key} slug={group.slug} productName={group.name} row={row} onOpen={setOpen} />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>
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

function ReportRow({
  slug,
  productName,
  row,
  onOpen,
}: {
  slug: string;
  productName: string;
  row: Row;
  onOpen: (o: { line: LabLine; flavor: string }) => void;
}) {
  const { flavor: f, line, ready } = row;
  return (
    <li
      className="grid gap-x-6 gap-y-3 border-b-2 border-white/10 py-5 md:grid-cols-[300px_1fr]"
      style={{ ["--row" as string]: f.color }}
    >
      <Link href={`/products/${slug}`} className="group flex items-center gap-4 self-start">
        <span className="relative flex h-20 w-20 shrink-0 items-center justify-center md:h-24 md:w-24">
          <span aria-hidden className="absolute inset-2 rounded-full opacity-25 blur-xl transition group-hover:opacity-50" style={{ background: f.color }} />
          <img
            src={packImage(slug, f.key)}
            alt=""
            loading="lazy"
            decoding="async"
            className="relative h-full w-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.6)] transition duration-300 group-hover:-rotate-6 group-hover:scale-110"
          />
        </span>
        <span>
          <span className="font-display block text-3xl leading-none transition group-hover:text-[var(--row)]">{f.name}</span>
          <span className="label mt-1.5 block text-[0.65rem]" style={{ color: f.color }}>
            {productName}
          </span>
        </span>
      </Link>

      {ready && line ? (
        <div className="flex flex-col gap-3 self-center sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="font-bold text-paper">Certificate of Analysis · {line.sample}</p>
            <p className="label mt-1 text-[0.62rem] text-smoke">
              Batch {line.batch}&nbsp;&nbsp;/&nbsp;&nbsp;Tested {line.completed}&nbsp;&nbsp;/&nbsp;&nbsp;{line.lab}
            </p>
          </div>
          <div className="flex shrink-0 gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onOpen({ line, flavor: f.key })}
              className="label flex items-center gap-2 border-2 px-4 py-3 text-[0.68rem] text-black transition hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#000]"
              style={{ borderColor: f.color, background: f.color }}
            >
              <FlaskConical className="h-4 w-4" /> Open report
            </button>
            <a
              href={labReportFiles(line, f.key).pdf}
              download={`Krunkd-${line.key}-${f.key}-COA.pdf`}
              className="flex w-12 items-center justify-center border-2 border-paper/30 transition hover:border-[var(--row)] hover:text-[var(--row)]"
              aria-label={`Download ${f.name} ${productName} lab report PDF`}
            >
              <Download className="h-5 w-5" />
            </a>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 self-center sm:flex-row sm:items-center sm:justify-between">
          <span className="label self-start border-2 px-4 py-2 text-[0.65rem]" style={{ borderColor: f.color, color: f.color }}>
            Report coming soon
          </span>
          <Link href="/contact" className="text-smoke underline-offset-4 hover:text-paper hover:underline">
            Ask us for it
          </Link>
        </div>
      )}
    </li>
  );
}
