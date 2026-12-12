import { FLAVOR_KEYS, FLAVORS, PRODUCT_KINDS } from "@shared/const";
import { builtInLabReport, labKey, resolveAllLabReports, resolveLabReport } from "@shared/labReports";
import { z } from "zod";
import { adminProc, publicProc, router } from "../appTrpc";
import * as db from "../db";

const target = z.object({
  productSlug: z.enum(PRODUCT_KINDS),
  flavorKey: z.enum(FLAVOR_KEYS),
});

export const labReportsRouter = router({
  /** What the public site shows. Falls back to the built-in reports if the database is down. */
  list: publicProc.query(async () => {
    try {
      return resolveAllLabReports(await db.listLabOverrides());
    } catch (err) {
      console.warn("[lab-reports] using built-in reports only:", err);
      return resolveAllLabReports([]);
    }
  }),

  /* ─── Admin ───────────────────────────────────────────────────────────── */

  adminList: adminProc.query(async () => {
    const overrides = await db.listLabOverrides();
    const byKey = new Map(overrides.map(o => [labKey(o.productSlug, o.flavorKey), o]));
    return PRODUCT_KINDS.map(slug => ({
      slug,
      rows: FLAVORS.map(f => {
        const override = byKey.get(labKey(slug, f.key)) ?? null;
        return {
          flavorKey: f.key,
          builtIn: builtInLabReport(slug, f.key),
          override,
          shown: resolveLabReport(slug, f.key, override ?? undefined),
        };
      }),
    }));
  }),

  /** The details shown next to the report. Applies to the built-in PDF too. */
  updateDetails: adminProc
    .input(
      target.extend({
        title: z.string().trim().max(255),
        lab: z.string().trim().max(255),
        batch: z.string().trim().max(120),
        testedOn: z.string().trim().max(32),
      })
    )
    .mutation(async ({ input }) => {
      const { productSlug, flavorKey, ...fields } = input;
      await db.upsertLabOverride(productSlug, flavorKey, fields);
      return { success: true };
    }),

  setHidden: adminProc.input(target.extend({ hidden: z.boolean() })).mutation(async ({ input }) => {
    await db.upsertLabOverride(input.productSlug, input.flavorKey, { hidden: input.hidden });
    return { success: true };
  }),

  /** Removes every admin change: back to the built-in report, or none. */
  reset: adminProc.input(target).mutation(async ({ input }) => {
    await db.deleteLabOverride(input.productSlug, input.flavorKey);
    return { success: true };
  }),
});
