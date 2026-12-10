import { Router, type Request, type Response } from "express";
import { movementQuerySchema, type MovementQuery } from "@medez/shared";
import { validateQuery } from "../../middleware/validate.js";
import { listInventoryMovements } from "./movements.service.js";

export function createMovementsRouter() {
  const router = Router();

  router.get("/", validateQuery(movementQuerySchema), async (_req: Request, res: Response) => {
    const query = res.locals.validatedQuery as MovementQuery;
    const result = await listInventoryMovements(query);
    res.status(200).json(result);
  });

  return router;
}
