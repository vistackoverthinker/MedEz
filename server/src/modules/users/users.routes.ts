import { Router, type Request, type Response } from "express";
import {
  createUserSchema,
  updateUserStatusSchema,
  type CreateUserInput,
  type UpdateUserStatusInput
} from "@medez/shared";
import { validateBody } from "../../middleware/validate.js";
import { createUserAccount, listUsers, updateUserStatus } from "./users.service.js";

export function createUsersRouter() {
  const router = Router();

  router.get("/", async (_req: Request, res: Response) => {
    const users = await listUsers();
    res.status(200).json({ users });
  });

  router.post("/", validateBody(createUserSchema), async (req: Request, res: Response) => {
    const input = req.body as CreateUserInput;
    const user = await createUserAccount(input, req.user!, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });
    res.status(201).json({ user });
  });

  router.patch(
    "/:id/status",
    validateBody(updateUserStatusSchema),
    async (req: Request, res: Response) => {
      const input = req.body as UpdateUserStatusInput;
      const targetId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const user = await updateUserStatus(targetId ?? "", input, req.user!, {
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
      });
      res.status(200).json({ user });
    }
  );

  return router;
}
