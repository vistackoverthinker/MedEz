import { Router, type Request, type Response } from "express";
import {
  adjustBatchStockSchema,
  batchQuerySchema,
  createBatchSchema,
  fefoPreviewQuerySchema,
  type AdjustBatchStockInput,
  type BatchQuery,
  type CreateBatchInput,
  type FefoPreviewQuery
} from "@medez/shared";
import { validateBody, validateQuery } from "../../middleware/validate.js";
import { adjustBatchStock, createBatch, listBatches } from "./batches.service.js";
import { previewFefoForMedicine } from "./fefo.js";

export function createBatchesRouter() {
  const router = Router();

  router.get("/", validateQuery(batchQuerySchema), async (_req: Request, res: Response) => {
    const query = res.locals.validatedQuery as BatchQuery;
    const result = await listBatches(query);
    res.status(200).json(result);
  });

  router.get(
    "/fefo-preview",
    validateQuery(fefoPreviewQuerySchema),
    async (_req: Request, res: Response) => {
      const query = res.locals.validatedQuery as FefoPreviewQuery;
      const preview = await previewFefoForMedicine(query.medicineId, query.quantity);
      res.status(200).json(preview);
    }
  );

  router.post("/", validateBody(createBatchSchema), async (req: Request, res: Response) => {
    const input = req.body as CreateBatchInput;
    const batch = await createBatch(input, req.user!, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });
    res.status(201).json({ batch });
  });

  router.post(
    "/:id/adjust",
    validateBody(adjustBatchStockSchema),
    async (req: Request, res: Response) => {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const batch = await adjustBatchStock(id ?? "", req.body as AdjustBatchStockInput, req.user!, {
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
      });
      res.status(200).json({ batch });
    }
  );

  return router;
}
