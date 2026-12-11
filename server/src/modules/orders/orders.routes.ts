import { Router, type Request, type Response } from "express";
import {
  cancelOrderSchema,
  confirmOrderSchema,
  orderListQuerySchema,
  reviewOrderSchema,
  type CancelOrderInput,
  type ConfirmOrderInput,
  type OrderListQuery,
  type ReviewOrderInput
} from "@medez/shared";
import { validateBody, validateQuery } from "../../middleware/validate.js";
import {
  cancelOrder,
  confirmOrderByAdmin,
  deliverOrderByAdmin,
  dispatchOrderByAdmin,
  getOrderDetail,
  listOrders,
  reviewOrderByAdmin
} from "./orders.service.js";

function paramString(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function createAdminOrdersRouter() {
  const router = Router();

  router.get("/", validateQuery(orderListQuerySchema), async (_req: Request, res: Response) => {
    const query = res.locals.validatedQuery as OrderListQuery;
    const result = await listOrders(query);
    res.status(200).json(result);
  });

  router.get("/:id", async (req: Request, res: Response) => {
    const order = await getOrderDetail(paramString(req.params.id));
    res.status(200).json({ order });
  });

  router.patch("/:id/review", validateBody(reviewOrderSchema), async (req: Request, res: Response) => {
    const order = await reviewOrderByAdmin(
      paramString(req.params.id),
      req.body as ReviewOrderInput,
      req.user!,
      { ipAddress: req.ip, userAgent: req.get("user-agent") }
    );
    res.status(200).json({ order });
  });

  router.post("/:id/confirm", validateBody(confirmOrderSchema), async (req: Request, res: Response) => {
    const result = await confirmOrderByAdmin(
      paramString(req.params.id),
      req.body as ConfirmOrderInput,
      req.user!,
      { ipAddress: req.ip, userAgent: req.get("user-agent") }
    );
    const { generatedInvoice, ...order } = result;
    res.status(200).json({ order, generatedInvoice });
  });

  router.post("/:id/dispatch", async (req: Request, res: Response) => {
    const order = await dispatchOrderByAdmin(
      paramString(req.params.id),
      req.user!,
      { ipAddress: req.ip, userAgent: req.get("user-agent") }
    );
    res.status(200).json({ order });
  });

  router.post("/:id/deliver", async (req: Request, res: Response) => {
    const order = await deliverOrderByAdmin(
      paramString(req.params.id),
      req.user!,
      { ipAddress: req.ip, userAgent: req.get("user-agent") }
    );
    res.status(200).json({ order });
  });

  router.post("/:id/cancel", validateBody(cancelOrderSchema), async (req: Request, res: Response) => {
    const order = await cancelOrder({
      orderId: paramString(req.params.id),
      input: req.body as CancelOrderInput,
      actor: req.user!,
      meta: { ipAddress: req.ip, userAgent: req.get("user-agent") }
    });
    res.status(200).json({ order });
  });

  return router;
}
