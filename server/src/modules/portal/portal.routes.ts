import { Router, type Request, type Response } from "express";
import { ClientModel } from "../../models/Client.js";
import { getDistributorPublicInfo } from "../settings/settings.service.js";

export function createPortalRouter() {
  const router = Router();

  router.get("/overview", async (req: Request, res: Response) => {
    const [distributorInfo, clientProfile] = await Promise.all([
      getDistributorPublicInfo(),
      ClientModel.findById(req.clientScopeId)
        .select(
          "clientCode pharmacyName ownerName phone whatsappNumber email gstin drugLicenseNumber addressLine1 city state stateCode pincode creditLimit paymentTermsDays isActive"
        )
        .lean()
    ]);

    res.status(200).json({
      clientId: req.clientScopeId,
      client: clientProfile ?? null,
      user: req.user,
      distributorInfo
    });
  });

  return router;
}
