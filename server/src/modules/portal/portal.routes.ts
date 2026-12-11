import { Router, type Request, type Response } from "express";
import {
  cancelOrderSchema,
  catalogueQuerySchema,
  orderListQuerySchema,
  submitOrderSchema,
  type CancelOrderInput,
  type CatalogueQuery,
  type OrderListQuery,
  type SubmitOrderInput
} from "@medez/shared";
import { validateBody, validateQuery } from "../../middleware/validate.js";
import { ClientModel } from "../../models/Client.js";
import { listPermittedCatalogueForClient } from "../catalogue/catalogue.service.js";
import { createPortalInvoicesRouter } from "../invoices/invoices.routes.js";
import { createNotificationsRouter } from "../notifications/notifications.routes.js";
import { createPortalReportsRouter } from "../reports/reports.routes.js";
import {
  cancelOrder,
  getOrderDetail,
  listOrders,
  submitClientOrder
} from "../orders/orders.service.js";
import { createPortalRequestsRouter } from "../requests/requests.routes.js";
import { getDistributorPublicInfo } from "../settings/settings.service.js";

function paramString(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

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

  router.get("/catalogue", validateQuery(catalogueQuerySchema), async (req: Request, res: Response) => {
    const query = res.locals.validatedQuery as CatalogueQuery;
    const result = await listPermittedCatalogueForClient(req.clientScopeId!, query);
    res.status(200).json(result);
  });

  router.get("/orders", validateQuery(orderListQuerySchema), async (req: Request, res: Response) => {
    const query = res.locals.validatedQuery as OrderListQuery;
    const result = await listOrders(query, req.clientScopeId!);
    res.status(200).json(result);
  });

  router.post("/orders", validateBody(submitOrderSchema), async (req: Request, res: Response) => {
    const order = await submitClientOrder(
      req.clientScopeId!,
      req.body as SubmitOrderInput,
      req.user!,
      { ipAddress: req.ip, userAgent: req.get("user-agent") }
    );
    res.status(201).json({ order });
  });

  router.get("/orders/:id", async (req: Request, res: Response) => {
    const order = await getOrderDetail(paramString(req.params.id), req.clientScopeId!);
    res.status(200).json({ order });
  });

  router.post(
    "/orders/:id/cancel",
    validateBody(cancelOrderSchema),
    async (req: Request, res: Response) => {
      const order = await cancelOrder({
        orderId: paramString(req.params.id),
        input: req.body as CancelOrderInput,
        actor: req.user!,
        meta: { ipAddress: req.ip, userAgent: req.get("user-agent") },
        scopedClientId: req.clientScopeId!
      });
      res.status(200).json({ order });
    }
  );

  router.use("/notifications", createNotificationsRouter("portal"));
  router.use("/requests", createPortalRequestsRouter());
  router.use("/invoices", createPortalInvoicesRouter());
  router.use("/reports", createPortalReportsRouter());

  return router;
}
