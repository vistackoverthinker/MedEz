import { Router, type Request, type Response } from "express";
import { auditLogQuerySchema, type AuditLogQuery } from "@medez/shared";
import { validateQuery } from "../../middleware/validate.js";
import { listAuditLogs } from "./audit.service.js";

export function createAuditRouter() {
  const router = Router();

  router.get("/", validateQuery(auditLogQuerySchema), async (_req: Request, res: Response) => {
    const query = res.locals.validatedQuery as AuditLogQuery;
    const result = await listAuditLogs(query);
    res.status(200).json(result);
  });

  return router;
}
