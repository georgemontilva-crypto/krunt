import { flavorByKey, FLAVORS, PRODUCT_KINDS, SEED_PRODUCTS } from "@shared/const";
import { LAB_REPORT_MAX_BYTES, productName, type PublicLabReport } from "@shared/labReports";
import { Eye, EyeOff, FileUp, FlaskConical, Pencil, RotateCcw, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Field, Input, Select } from "@/components/Form";
import { packImage } from "@/lib/store";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { AdminTitle } from "./AdminApp";

type Details = { title: string; lab: string; batch: string; testedOn: string };

const fmtSize = (n: number | null | undefined) =>
  n == null ? "" : n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

/** Sends the PDF as the request body; the details travel in the query string. */
async function uploadLabReport(file: File, products: string[], flavor: string, d: Details) {
  if (file.size > LAB_REPORT_MAX_BYTES) throw new Error(`The PDF is too big (max ${LAB_REPORT_MAX_BYTES / 1024 / 1024} MB)`);
  const q = new URLSearchParams({ products: products.join(","), flavor, fileName: file.name, ...d });
  const res = await fetch(`/api/admin/lab-reports/upload?${q}`, {
    method: "POST",
    headers: { "Content-Type": "application/pdf" },
    body: file,
    credentials: "same-origin",
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(body.error || `Upload failed (${res.status})`);
}

const SORTED = [...SEED_PRODUCTS].sort((a, b) => a.sortOrder - b.sortOrder);

export function AdminLabReports() {
  const utils = trpc.useUtils();
  const { data, isLoading, isError, error } = trpc.labReports.adminList.useQuery();
  const refresh = () => Promise.all([utils.labReports.adminList.invalidate(), utils.labReports.list.invalidate()]);

  return (
    <>
      <AdminTitle title="Lab Reports">
        <a href="/lab-reports" target="_blank" rel="noopener" className="btn btn-ghost min-h-10 px-4 text-sm">
          View on site →
        </a>
      </AdminTitle>
      <p className="-mt-4 mb-8 max-w-3xl text-smoke">
        Upload a certificate of analysis (PDF) for any product and flavor. The reports that came with the site show until you replace them;{" "}
        <span className="text-paper">Restore original</span> undoes your changes.
      </p>

      <UploadForm onDone={refresh} />

      {isLoading && <div className="mt-10 h-64 animate-pulse bg-white/5" />}
      {isError && <p className="mt-10 text-blood">Couldn't load the lab reports: {error.message}</p>}

      <div className="mt-12 space-y-10">
        {data?.map(group => (
          <section key={group.slug} className="border-2 border-white/10">
            <div className="flex items-center gap-4 border-b-2 border-white/10 px-5 py-4">
              <img src={packImage(group.slug, "big-nasty")} alt="" className="h-14 w-auto" />
              <h2 className="font-display flex-1 text-4xl">{productName(group.slug)}</h2>
              <span className="label text-[0.65rem] text-smoke">
                {group.rows.filter(r => r.shown).length} / {group.rows.length} on site
              </span>
            </div>
            <ul className="divide-y-2 divide-white/5">
              {group.rows.map(row => (
                <ReportRow key={row.flavorKey} slug={group.slug} row={row} onChanged={refresh} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

/* ─── Upload ────────────────────────────────────────────────────────────── */

function UploadForm({ onDone }: { onDone: () => Promise<unknown> }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [products, setProducts] = useState<string[]>([]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const file = fd.get("file");
    const flavor = String(fd.get("flavor") ?? "");
    if (!(file instanceof File) || file.size === 0) return toast.error("Choose the PDF to upload");
    if (!flavor) return toast.error("Choose the flavor");
    if (products.length === 0) return toast.error("Tick at least one product");
    const g = (k: string) => String(fd.get(k) ?? "").trim();
    setBusy(true);
    try {
      await uploadLabReport(file, products, flavor, { title: g("title"), lab: g("lab"), batch: g("batch"), testedOn: g("testedOn") });
      toast.success(`${flavorByKey(flavor).name} lab report uploaded to ${products.map(productName).join(", ")}`);
      formRef.current?.reset();
      setProducts([]);
      await onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form ref={formRef} onSubmit={submit} className="border-2 border-[var(--flavor)] bg-black/40 p-5 md:p-7">
      <h2 className="font-display flex items-center gap-3 text-4xl">
        <FileUp className="h-7 w-7 text-[var(--flavor)]" /> Upload a lab report
      </h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Field label="PDF file" hint={`PDF only, up to ${LAB_REPORT_MAX_BYTES / 1024 / 1024} MB`} className="md:col-span-2">
          <input
            name="file"
            type="file"
            accept="application/pdf,.pdf"
            required
            className="field cursor-pointer file:mr-4 file:border-0 file:bg-[var(--flavor)] file:px-3 file:py-1.5 file:font-bold file:text-black"
          />
        </Field>
        <Field label="Flavor">
          <Select name="flavor" required defaultValue="">
            <option value="" disabled>
              Choose a flavor
            </option>
            {FLAVORS.map(f => (
              <option key={f.key} value={f.key}>
                {f.name}
              </option>
            ))}
          </Select>
        </Field>
        <div>
          <span className="label mb-2 block text-smoke">Applies to</span>
          <div className="flex flex-wrap gap-2">
            {SORTED.map(p => {
              const on = products.includes(p.slug);
              return (
                <button
                  key={p.slug}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setProducts(list => (on ? list.filter(s => s !== p.slug) : [...list, p.slug]))}
                  className={cn("border-2 px-3 py-2 text-sm font-bold transition", on ? "border-[var(--flavor)] bg-[var(--flavor)] text-black" : "border-white/20 hover:border-white/50")}
                >
                  {p.shortName}
                </button>
              );
            })}
          </div>
        </div>
        <Field label="Title"><Input name="title" defaultValue="Certificate of Analysis" maxLength={255} /></Field>
        <Field label="Lab"><Input name="lab" placeholder="e.g. HiRes Labs" maxLength={255} /></Field>
        <Field label="Batch / lot"><Input name="batch" placeholder="e.g. PS270373-001" maxLength={120} /></Field>
        <Field label="Tested on"><Input name="testedOn" placeholder="e.g. 11/02/2026" maxLength={32} /></Field>
      </div>
      <button type="submit" disabled={busy} className="btn btn-spray mt-6 w-full md:w-auto">
        <Upload className="h-5 w-5" /> {busy ? "Uploading…" : "Upload lab report"}
      </button>
    </form>
  );
}

/* ─── One product × flavour ─────────────────────────────────────────────── */

type AdminRow = {
  flavorKey: string;
  builtIn: PublicLabReport | null;
  override: {
    hidden: boolean;
    title: string | null;
    lab: string | null;
    batch: string | null;
    testedOn: string | null;
    fileName: string | null;
    sizeBytes: number | null;
    hasFile: boolean;
  } | null;
  shown: PublicLabReport | null;
};

function currentDetails(row: AdminRow): Details {
  const o = row.override;
  const b = row.builtIn;
  const pick = (v: string | null | undefined, fb: string | undefined) => (v != null ? v : fb ?? "");
  return {
    title: pick(o?.title, b?.title ?? "Certificate of Analysis"),
    lab: pick(o?.lab, b?.lab),
    batch: pick(o?.batch, b?.batch),
    testedOn: pick(o?.testedOn, b?.testedOn),
  };
}

function ReportRow({ slug, row, onChanged }: { slug: string; row: AdminRow; onChanged: () => Promise<unknown> }) {
  const f = flavorByKey(row.flavorKey);
  const o = row.override;
  const details = currentDetails(row);
  const fileRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const target = { productSlug: slug as (typeof PRODUCT_KINDS)[number], flavorKey: row.flavorKey as (typeof FLAVORS)[number]["key"] };
  const setHidden = trpc.labReports.setHidden.useMutation();
  const reset = trpc.labReports.reset.useMutation();
  const update = trpc.labReports.updateDetails.useMutation();

  const hasPdf = Boolean(o?.hasFile || row.builtIn);
  const status = o?.hidden
    ? { t: "Hidden", c: "border-white/30 text-smoke" }
    : o?.hasFile
      ? { t: "Uploaded", c: "border-lime text-lime" }
      : row.builtIn
        ? { t: o ? "Built-in · edited" : "Built-in", c: "border-white/40 text-paper" }
        : { t: "No report", c: "border-blood text-blood" };

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      await onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  const replace = (file: File) =>
    run(() => uploadLabReport(file, [slug], row.flavorKey, details), `${f.name} · ${productName(slug)}: PDF uploaded`);

  const viewUrl = row.shown?.pdfUrl ?? (row.builtIn?.pdfUrl || null);

  return (
    <li className={cn("px-5 py-4", busy && "pointer-events-none opacity-60")}>
      <div className="flex flex-wrap items-center gap-4">
        <img src={packImage(slug, row.flavorKey)} alt="" className="h-14 w-12 object-contain" />
        <div className="min-w-[180px] flex-1">
          <p className="font-display text-2xl leading-none" style={{ color: f.color }}>
            {f.name}
          </p>
          <p className="mt-1 text-sm text-smoke">
            {hasPdf ? [details.title, details.lab, details.batch && `Batch ${details.batch}`, details.testedOn && `Tested ${details.testedOn}`].filter(Boolean).join(" · ") : "Nothing to show on the site yet"}
          </p>
          {o?.hasFile && <p className="mt-0.5 text-xs text-smoke">{o.fileName} · {fmtSize(o.sizeBytes)}</p>}
        </div>
        <span className={cn("label border-2 px-2 py-1 text-[0.6rem]", status.c)}>{status.t}</span>

        <div className="flex flex-wrap gap-1.5">
          {viewUrl && !o?.hidden && (
            <a href={viewUrl} target="_blank" rel="noopener" className="admin-act" title="Open the PDF">
              <FlaskConical className="h-4 w-4" /> View
            </a>
          )}
          <button type="button" className="admin-act" onClick={() => fileRef.current?.click()} title="Upload a PDF for this product and flavor">
            <Upload className="h-4 w-4" /> {hasPdf ? "Replace PDF" : "Upload PDF"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={e => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void replace(file);
            }}
          />
          {hasPdf && (
            <button type="button" className="admin-act" onClick={() => setEditing(v => !v)}>
              <Pencil className="h-4 w-4" /> Details
            </button>
          )}
          {hasPdf && (
            <button
              type="button"
              className="admin-act"
              onClick={() => run(() => setHidden.mutateAsync({ ...target, hidden: !o?.hidden }), o?.hidden ? "Shown on the site" : "Hidden from the site")}
            >
              {o?.hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />} {o?.hidden ? "Show" : "Hide"}
            </button>
          )}
          {o && (
            <button
              type="button"
              className="admin-act hover:!border-blood hover:!text-blood"
              onClick={() => {
                const msg = o.hasFile
                  ? row.builtIn
                    ? "Delete the uploaded PDF and go back to the report that came with the site?"
                    : "Delete the uploaded PDF? This flavor will show \"Report coming soon\"."
                  : "Undo your changes to this report?";
                if (window.confirm(msg)) void run(() => reset.mutateAsync(target), "Restored");
              }}
            >
              <RotateCcw className="h-4 w-4" /> {o.hasFile && !row.builtIn ? "Delete" : "Restore original"}
            </button>
          )}
        </div>
      </div>

      {editing && (
        <form
          className="mt-4 grid gap-3 border-l-4 border-[var(--flavor)] pl-4 md:grid-cols-4"
          onSubmit={e => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const g = (k: string) => String(fd.get(k) ?? "").trim();
            void run(async () => {
              await update.mutateAsync({ ...target, title: g("title"), lab: g("lab"), batch: g("batch"), testedOn: g("testedOn") });
              setEditing(false);
            }, "Details saved");
          }}
        >
          <Field label="Title"><Input name="title" defaultValue={details.title} maxLength={255} /></Field>
          <Field label="Lab"><Input name="lab" defaultValue={details.lab} maxLength={255} /></Field>
          <Field label="Batch / lot"><Input name="batch" defaultValue={details.batch} maxLength={120} /></Field>
          <Field label="Tested on"><Input name="testedOn" defaultValue={details.testedOn} maxLength={32} /></Field>
          <div className="flex gap-2 md:col-span-4">
            <button type="submit" className="btn btn-spray min-h-10 px-4 text-sm">Save details</button>
            <button type="button" className="btn btn-ghost min-h-10 px-4 text-sm" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      )}
    </li>
  );
}
