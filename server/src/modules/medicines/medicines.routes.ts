import { Router, type Request, type Response } from "express";
import {
  medicineInputSchema,
  medicineQuerySchema,
  medicineUpdateSchema,
  type MedicineInput,
  type MedicineQuery,
  type MedicineUpdateInput
} from "@medez/shared";
import { validateBody, validateQuery } from "../../middleware/validate.js";
import {
  createMedicine,
  getInventoryOverviewStats,
  listMedicinesWithInventory,
  updateMedicine
} from "./medicines.service.js";

export function createMedicinesRouter() {
  const router = Router();

  router.get("/stats", async (_req: Request, res: Response) => {
    const stats = await getInventoryOverviewStats();
    res.status(200).json({ stats });
  });

  router.get("/", validateQuery(medicineQuerySchema), async (_req: Request, res: Response) => {
    const query = res.locals.validatedQuery as MedicineQuery;
    const result = await listMedicinesWithInventory(query);
    res.status(200).json(result);
  });

  router.post("/", validateBody(medicineInputSchema), async (req: Request, res: Response) => {
    const input = req.body as MedicineInput;
    const medicine = await createMedicine(input, req.user!, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });
    res.status(201).json({ medicine });
  });

  router.patch("/:id", validateBody(medicineUpdateSchema), async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const medicine = await updateMedicine(id ?? "", req.body as MedicineUpdateInput, req.user!, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });
    res.status(200).json({ medicine });
  });

  return router;
}
