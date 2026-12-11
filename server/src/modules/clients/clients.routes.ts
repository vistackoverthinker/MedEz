import { Router, type Request, type Response } from "express";
import {
  clientPricingInputSchema,
  clientQuerySchema,
  createClientWithUserSchema,
  portalUserProvisionSchema,
  updateClientSchema,
  updateClientStatusSchema,
  type ClientPricingInput,
  type ClientQuery,
  type CreateClientWithUserInput,
  type PortalUserProvisionInput,
  type UpdateClientInput,
  type UpdateClientStatusInput
} from "@medez/shared";
import { validateBody, validateQuery } from "../../middleware/validate.js";
import {
  addPortalUserToClient,
  createClient,
  getClientDetail,
  listClients,
  removeClientPricing,
  updateClient,
  updateClientStatus,
  upsertClientPricing
} from "./clients.service.js";

function paramString(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function createClientsRouter() {
  const router = Router();

  router.get("/", validateQuery(clientQuerySchema), async (_req: Request, res: Response) => {
    const query = res.locals.validatedQuery as ClientQuery;
    const result = await listClients(query);
    res.status(200).json(result);
  });

  router.post(
    "/",
    validateBody(createClientWithUserSchema),
    async (req: Request, res: Response) => {
      const input = req.body as CreateClientWithUserInput;
      const result = await createClient(input, req.user!, {
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
      });
      res.status(201).json(result);
    }
  );

  router.get("/:id", async (req: Request, res: Response) => {
    const detail = await getClientDetail(paramString(req.params.id));
    res.status(200).json(detail);
  });

  router.patch("/:id", validateBody(updateClientSchema), async (req: Request, res: Response) => {
    const client = await updateClient(
      paramString(req.params.id),
      req.body as UpdateClientInput,
      req.user!,
      {
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
      }
    );
    res.status(200).json({ client });
  });

  router.patch(
    "/:id/status",
    validateBody(updateClientStatusSchema),
    async (req: Request, res: Response) => {
      const client = await updateClientStatus(
        paramString(req.params.id),
        req.body as UpdateClientStatusInput,
        req.user!,
        {
          ipAddress: req.ip,
          userAgent: req.get("user-agent")
        }
      );
      res.status(200).json({ client });
    }
  );

  router.post(
    "/:id/users",
    validateBody(portalUserProvisionSchema),
    async (req: Request, res: Response) => {
      const user = await addPortalUserToClient(
        paramString(req.params.id),
        req.body as PortalUserProvisionInput,
        req.user!,
        {
          ipAddress: req.ip,
          userAgent: req.get("user-agent")
        }
      );
      res.status(201).json({ user });
    }
  );

  router.put(
    "/:id/pricing",
    validateBody(clientPricingInputSchema),
    async (req: Request, res: Response) => {
      const item = await upsertClientPricing(
        paramString(req.params.id),
        req.body as ClientPricingInput,
        req.user!,
        {
          ipAddress: req.ip,
          userAgent: req.get("user-agent")
        }
      );
      res.status(200).json({ pricingItem: item });
    }
  );

  router.delete("/:id/pricing/:medicineId", async (req: Request, res: Response) => {
    await removeClientPricing(
      paramString(req.params.id),
      paramString(req.params.medicineId),
      req.user!,
      {
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
      }
    );
    res.status(200).json({ status: "ok" });
  });

  return router;
}
