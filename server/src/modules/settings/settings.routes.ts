import { Router, type Request, type Response } from "express";
import { companySettingsInputSchema, type CompanySettingsInput } from "@medez/shared";
import { validateBody } from "../../middleware/validate.js";
import { getCompanySettings, upsertCompanySettings } from "./settings.service.js";

export function createSettingsRouter() {
  const router = Router();

  router.get("/", async (_req: Request, res: Response) => {
    const settings = await getCompanySettings();
    res.status(200).json({ settings });
  });

  router.put("/", validateBody(companySettingsInputSchema), async (req: Request, res: Response) => {
    const input = req.body as CompanySettingsInput;
    const settings = await upsertCompanySettings(input, req.user!, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });
    res.status(200).json({ settings });
  });

  return router;
}
