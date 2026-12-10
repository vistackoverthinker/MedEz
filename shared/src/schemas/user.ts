import { z } from "zod";
import { USER_ROLES } from "../constants/domain.js";

export const createUserSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Valid email is required"),
    password: z.string().min(8, "Password must be at least 8 characters").max(128),
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
    phone: z.string().trim().min(10).max(20).optional().or(z.literal("")),
    role: z.enum(USER_ROLES),
    clientId: z.string().trim().optional().nullable()
  })
  .superRefine((val, ctx) => {
    if (val.role === "pharmacy_client" && !val.clientId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "clientId is required for pharmacy client users",
        path: ["clientId"]
      });
    }
    if (val.role === "distributor_admin" && val.clientId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Distributor admin users cannot be bound to a clientId",
        path: ["clientId"]
      });
    }
  });

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserStatusSchema = z.object({
  isActive: z.boolean()
});

export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;

export const userListItemSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string(),
  phone: z.string().optional(),
  role: z.enum(USER_ROLES),
  clientId: z.string().nullable().optional(),
  isActive: z.boolean(),
  lastLoginAt: z.string().nullable().optional(),
  createdAt: z.string()
});

export type UserListItem = z.infer<typeof userListItemSchema>;
