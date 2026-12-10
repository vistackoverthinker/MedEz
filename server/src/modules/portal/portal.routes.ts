import { Router, type Request, type Response } from "express";
import { getDistributorPublicInfo } from "../settings/settings.service.js";

export function createPortalRouter() {
  const router = Router();

  router.get("/overview", async (req: Request, res: Response) => {
    const distributorInfo = await getDistributorPublicInfo();
    res.status(200).json({
      clientId: req.clientScopeId,
      user: req.user,
      distributorInfo
    });
  });

  return router;
}
