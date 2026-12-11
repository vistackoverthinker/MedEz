import { Router, type Request, type Response } from "express";
import {
  REPORT_TYPES,
  reportDateRangeQuerySchema,
  type ReportDateRangeQuery,
  type ReportType
} from "@medez/shared";
import { validateQuery } from "../../middleware/validate.js";
import { AppError } from "../../utils/errors.js";
import {
  exportReportCsvByType,
  getExpiryRiskReport,
  getInventoryValuationReport,
  getOrderHistoryReport,
  getPortalSpendSummary,
  getReceivablesAgingReport,
  getSalesReport
} from "./reports.service.js";

export function createAdminReportsRouter() {
  const router = Router();

  router.get(
    "/sales",
    validateQuery(reportDateRangeQuerySchema),
    async (_req: Request, res: Response) => {
      const query = res.locals.validatedQuery as ReportDateRangeQuery;
      const report = await getSalesReport(query);
      res.status(200).json(report);
    }
  );

  router.get("/inventory", async (_req: Request, res: Response) => {
    const report = await getInventoryValuationReport();
    res.status(200).json(report);
  });

  router.get("/expiry", async (_req: Request, res: Response) => {
    const report = await getExpiryRiskReport();
    res.status(200).json(report);
  });

  router.get("/receivables", async (_req: Request, res: Response) => {
    const report = await getReceivablesAgingReport();
    res.status(200).json(report);
  });

  router.get(
    "/orders",
    validateQuery(reportDateRangeQuerySchema),
    async (_req: Request, res: Response) => {
      const query = res.locals.validatedQuery as ReportDateRangeQuery;
      const report = await getOrderHistoryReport(query);
      res.status(200).json(report);
    }
  );

  router.get(
    "/:type/export.csv",
    validateQuery(reportDateRangeQuerySchema),
    async (req: Request, res: Response) => {
      const typeParam = Array.isArray(req.params.type) ? req.params.type[0] : req.params.type;
      if (!typeParam || !(REPORT_TYPES as readonly string[]).includes(typeParam)) {
        throw new AppError(400, "INVALID_REPORT_TYPE", "Unsupported report type");
      }
      const query = res.locals.validatedQuery as ReportDateRangeQuery;
      const exported = await exportReportCsvByType(typeParam as ReportType, query);
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${exported.fileName}"`);
      res.status(200).send(exported.csv);
    }
  );

  return router;
}

export function createPortalReportsRouter() {
  const router = Router();

  router.get("/summary", async (req: Request, res: Response) => {
    const summary = await getPortalSpendSummary(req.clientScopeId!);
    res.status(200).json(summary);
  });

  return router;
}
