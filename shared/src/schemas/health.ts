import { z } from "zod";

export const healthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  service: z.literal("medez-api"),
  timestamp: z.string(),
  database: z.enum(["connected", "disconnected"])
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
