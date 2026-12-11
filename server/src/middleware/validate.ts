import type { NextFunction, Request, Response } from "express";
import type { z } from "zod";
import { AppError } from "../utils/errors.js";

export function validateBody<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return next(
        new AppError(400, "VALIDATION_ERROR", "Request body validation failed", parsed.error.flatten().fieldErrors)
      );
    }
    req.body = parsed.data;
    return next();
  };
}

export function validateQuery<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      return next(
        new AppError(400, "VALIDATION_ERROR", "Query parameter validation failed", parsed.error.flatten().fieldErrors)
      );
    }
    res.locals.validatedQuery = parsed.data;
    return next();
  };
}
