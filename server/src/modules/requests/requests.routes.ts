import { Router, type Request, type Response } from "express";
import {
  createMedicineRequestSchema,
  medicineRequestQuerySchema,
  respondMedicineRequestSchema,
  type CreateMedicineRequestInput,
  type MedicineRequestQuery,
  type RespondMedicineRequestInput
} from "@medez/shared";
import { validateBody, validateQuery } from "../../middleware/validate.js";
import {
  createMedicineRequest,
  listMedicineRequests,
  respondToMedicineRequest
} from "./requests.service.js";

function paramString(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function createPortalRequestsRouter() {
  const router = Router();

  router.get("/", validateQuery(medicineRequestQuerySchema), async (req: Request, res: Response) => {
    const query = res.locals.validatedQuery as MedicineRequestQuery;
    const result = await listMedicineRequests(query, req.clientScopeId!);
    res.status(200).json(result);
  });

  router.post("/", validateBody(createMedicineRequestSchema), async (req: Request, res: Response) => {
    const requestItem = await createMedicineRequest(
      req.clientScopeId!,
      req.body as CreateMedicineRequestInput,
      req.user!,
      { ipAddress: req.ip, userAgent: req.get("user-agent") }
    );
    res.status(201).json({ requestItem });
  });

  return router;
}

export function createAdminRequestsRouter() {
  const router = Router();

  router.get("/", validateQuery(medicineRequestQuerySchema), async (_req: Request, res: Response) => {
    const query = res.locals.validatedQuery as MedicineRequestQuery;
    const result = await listMedicineRequests(query);
    res.status(200).json(result);
  });

  router.patch(
    "/:id/respond",
    validateBody(respondMedicineRequestSchema),
    async (req: Request, res: Response) => {
      const requestItem = await respondToMedicineRequest(
        paramString(req.params.id),
        req.body as RespondMedicineRequestInput,
        req.user!,
        { ipAddress: req.ip, userAgent: req.get("user-agent") }
      );
      res.status(200).json({ requestItem });
    }
  );

  return router;
}
