import { Router, type Request, type Response } from "express";
import { notificationQuerySchema, type NotificationQuery } from "@medez/shared";
import { validateQuery } from "../../middleware/validate.js";
import { listNotifications, markNotificationRead } from "./notifications.service.js";

export function createNotificationsRouter(scope: "admin" | "portal") {
  const router = Router();

  router.get("/", validateQuery(notificationQuerySchema), async (req: Request, res: Response) => {
    const query = res.locals.validatedQuery as NotificationQuery;
    const role = scope === "admin" ? "distributor_admin" : "pharmacy_client";
    const clientId = scope === "portal" ? (req.clientScopeId ?? null) : null;
    const result = await listNotifications(role, clientId, query);
    res.status(200).json(result);
  });

  router.patch("/:id/read", async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const role = scope === "admin" ? "distributor_admin" : "pharmacy_client";
    const clientId = scope === "portal" ? (req.clientScopeId ?? null) : null;
    const item = await markNotificationRead(id ?? "", role, clientId);
    res.status(200).json({ notification: item });
  });

  return router;
}
