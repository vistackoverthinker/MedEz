import { Router, type Request, type RequestHandler, type Response } from "express";
import { changePasswordSchema, loginSchema, type ChangePasswordInput, type LoginInput } from "@medez/shared";
import { validateBody } from "../../middleware/validate.js";
import { AppError } from "../../utils/errors.js";
import {
  changeUserPassword,
  loginWithEmail,
  logoutSession,
  refreshAuthTokens,
  type AuthRuntimeConfig
} from "./auth.service.js";

const REFRESH_COOKIE_NAME = "medez_refresh";

function setRefreshCookie(res: Response, token: string, isProduction: boolean) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
    path: "/api/v1/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

function clearRefreshCookie(res: Response, isProduction: boolean) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
    path: "/api/v1/auth"
  });
}

function extractMeta(req: Request) {
  return {
    ipAddress: req.ip,
    userAgent: req.get("user-agent")
  };
}

export function createAuthRouter(
  config: AuthRuntimeConfig,
  requireAuth: RequestHandler,
  isProduction: boolean
) {
  const router = Router();

  router.post("/login", validateBody(loginSchema), async (req: Request, res: Response) => {
    const input = req.body as LoginInput;
    const result = await loginWithEmail(input, config, extractMeta(req));
    setRefreshCookie(res, result.refreshToken, isProduction);
    res.status(200).json({
      accessToken: result.accessToken,
      user: result.user
    });
  });

  router.post("/refresh", async (req: Request, res: Response) => {
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!refreshToken) {
      throw new AppError(401, "UNAUTHORIZED", "Refresh token cookie is missing");
    }

    const result = await refreshAuthTokens(refreshToken, config);
    setRefreshCookie(res, result.refreshToken, isProduction);
    res.status(200).json({
      accessToken: result.accessToken,
      user: result.user
    });
  });

  router.post("/logout", async (req: Request, res: Response) => {
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await logoutSession(refreshToken, config, extractMeta(req));
    clearRefreshCookie(res, isProduction);
    res.status(200).json({ status: "ok" });
  });

  router.get("/me", requireAuth, (req: Request, res: Response) => {
    res.status(200).json({
      user: {
        ...req.user,
        isActive: true
      }
    });
  });

  router.post(
    "/change-password",
    requireAuth,
    validateBody(changePasswordSchema),
    async (req: Request, res: Response) => {
      const input = req.body as ChangePasswordInput;
      await changeUserPassword(req.user!.id, input, extractMeta(req));
      clearRefreshCookie(res, isProduction);
      res.status(200).json({ status: "ok", message: "Password updated successfully" });
    }
  );

  return router;
}
