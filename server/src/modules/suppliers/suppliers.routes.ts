import { Router, type Request, type Response } from "express";
import { supplierInputSchema, type SupplierInput } from "@medez/shared";
import { validateBody } from "../../middleware/validate.js";
import { createSupplier, listSuppliers, updateSupplier } from "./suppliers.service.js";

export function createSuppliersRouter() {
  const router = Router();

  router.get("/", async (req: Request, res: Response) => {
    const includeInactive = req.query.includeInactive !== "false";
    const suppliers = await listSuppliers(includeInactive);
    res.status(200).json({ suppliers });
  });

  router.post("/", validateBody(supplierInputSchema), async (req: Request, res: Response) => {
    const input = req.body as SupplierInput;
    const supplier = await createSupplier(input, req.user!, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });
    res.status(201).json({ supplier });
  });

  router.patch("/:id", validateBody(supplierInputSchema.partial()), async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const supplier = await updateSupplier(id ?? "", req.body as Partial<SupplierInput>, req.user!, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });
    res.status(200).json({ supplier });
  });

  return router;
}
