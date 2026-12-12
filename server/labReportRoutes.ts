import { FLAVOR_KEYS, PRODUCT_KINDS } from "@shared/const";
import { LAB_REPORT_MAX_BYTES } from "@shared/labReports";
import express, { type Express } from "express";
import { getAdminToken, verifySession } from "./auth";
import * as db from "./db";

function safeFileName(name: string): string {
  const base =
    name
      .normalize("NFKD")
      .replace(/[^\w.\-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(-120) || "lab-report";
  return base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
}

/** An empty query value means "blank on the site"; a missing one means "keep the built-in value". */
const textParam = (v: unknown, max: number): string | null =>
  typeof v === "string" ? v.trim().slice(0, max) : null;

/**
 * The two plain HTTP routes lab reports need besides tRPC: the admin upload
 * (a PDF is too big to go through JSON) and the public download of an
 * uploaded PDF, which is stored in MySQL.
 */
export function registerLabReportRoutes(app: Express) {
  app.post(
    "/api/admin/lab-reports/upload",
    express.raw({ type: () => true, limit: LAB_REPORT_MAX_BYTES }),
    async (req, res) => {
      try {
        const session = await verifySession(getAdminToken(req), "admin");
        if (!session || !(await db.getAdminById(session.sub))) {
          res.status(401).json({ error: "Admin sign-in required" });
          return;
        }

        const flavor = String(req.query.flavor ?? "");
        const products = String(req.query.products ?? "")
          .split(",")
          .map(s => s.trim())
          .filter(Boolean);
        if (!(FLAVOR_KEYS as readonly string[]).includes(flavor)) {
          res.status(400).json({ error: "Unknown flavor" });
          return;
        }
        if (products.length === 0 || products.some(p => !(PRODUCT_KINDS as readonly string[]).includes(p))) {
          res.status(400).json({ error: "Pick at least one product" });
          return;
        }

        const body = req.body as Buffer;
        if (!Buffer.isBuffer(body) || body.length === 0) {
          res.status(400).json({ error: "The file is empty" });
          return;
        }
        // Check the bytes, not the name or the browser's guess.
        if (body.subarray(0, 1024).indexOf("%PDF-") === -1) {
          res.status(400).json({ error: "Lab reports must be PDF files" });
          return;
        }

        const fields = {
          hidden: false,
          title: textParam(req.query.title, 255),
          lab: textParam(req.query.lab, 255),
          batch: textParam(req.query.batch, 120),
          testedOn: textParam(req.query.testedOn, 32),
          fileName: safeFileName(String(req.query.fileName ?? "lab-report.pdf")),
          sizeBytes: body.length,
          file: body,
        };
        for (const slug of products) await db.upsertLabOverride(slug, flavor, fields);
        res.json({ ok: true, products, flavor, sizeBytes: body.length });
      } catch (err) {
        console.error("[lab-reports] upload failed:", err);
        res.status(500).json({ error: err instanceof Error ? err.message : "Upload failed" });
      }
    }
  );

  // A larger file is turned away before the handler runs; say so plainly.
  app.use("/api/admin/lab-reports/upload", ((err, _req, res, next) => {
    if (err?.type === "entity.too.large") {
      res.status(413).json({ error: `The PDF is too big (max ${LAB_REPORT_MAX_BYTES / 1024 / 1024} MB)` });
      return;
    }
    next(err);
  }) as express.ErrorRequestHandler);

  app.get("/api/lab-reports/:id/:name", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(404).end();
      return;
    }
    try {
      const row = await db.getLabFile(id);
      if (!row?.file || row.hidden) {
        res.status(404).type("text/plain").send("Lab report not found");
        return;
      }
      const name = row.fileName || "lab-report.pdf";
      res.set({
        "Content-Type": "application/pdf",
        "Content-Length": String(row.file.length),
        "Content-Disposition": `${req.query.download ? "attachment" : "inline"}; filename="${name.replace(/"/g, "")}"`,
        // The URL carries ?v=<updated time>, so a replaced PDF gets a new URL.
        "Cache-Control": "public, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(row.file);
    } catch (err) {
      console.error("[lab-reports] download failed:", err);
      res.status(500).type("text/plain").send("Could not load the lab report");
    }
  });
}
