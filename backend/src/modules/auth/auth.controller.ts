import type { Request, Response } from "express";
import {
  ACCESS_TOKEN_COOKIE,
  clearAuthCookies,
  getAccessCookieOptions,
  getRefreshCookieOptions,
  REFRESH_TOKEN_COOKIE,
} from "../../config/auth.js";
import { CSRF_COOKIE_NAME, issueCsrfCookie } from "../../middleware/csrf.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  refreshUserSession,
  registerUser,
} from "./auth.service.js";
import type { LoginInput, LogoutInput, RegisterInput } from "./auth.validator.js";

function setSessionCookies(
  res: Response,
  accessToken: string,
  refreshToken: string
): void {
  res.cookie(ACCESS_TOKEN_COOKIE, accessToken, getAccessCookieOptions());
  res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, getRefreshCookieOptions());
  issueCsrfCookie(res);
}

export const csrfToken = asyncHandler(async (req: Request, res: Response) => {
  const existing =
    typeof req.cookies?.[CSRF_COOKIE_NAME] === "string" &&
    req.cookies[CSRF_COOKIE_NAME].trim().length > 0
      ? req.cookies[CSRF_COOKIE_NAME].trim()
      : undefined;

  const token = issueCsrfCookie(res, existing);

  res.status(200).json({
    success: true,
    data: { csrfToken: token },
  });
});

export const register = asyncHandler(async (_req: Request, res: Response) => {
  const input = res.locals.validated?.body as RegisterInput;
  const result = await registerUser(input);

  setSessionCookies(res, result.accessToken, result.refreshToken);

  res.status(201).json({
    success: true,
    data: { user: result.user },
  });
});

export const login = asyncHandler(async (_req: Request, res: Response) => {
  const input = res.locals.validated?.body as LoginInput;
  const result = await loginUser(input);

  setSessionCookies(res, result.accessToken, result.refreshToken);

  res.status(200).json({
    success: true,
    data: { user: result.user },
  });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined;

  try {
    const tokens = await refreshUserSession(rawRefreshToken);
    setSessionCookies(res, tokens.accessToken, tokens.refreshToken);

    res.status(200).json({
      success: true,
      data: { refreshed: true },
    });
  } catch (error) {
    clearAuthCookies(res);
    throw error;
  }
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined;
  const body = (res.locals.validated?.body || {}) as LogoutInput;

  await logoutUser(rawRefreshToken, Boolean(body?.allDevices));
  clearAuthCookies(res);

  res.status(200).json({
    success: true,
    message: "Session terminated",
  });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await getCurrentUser(req.user!.id);

  res.status(200).json({
    success: true,
    data: { user },
  });
});
