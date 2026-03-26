import { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../lib/jwt";
import { fail } from "../lib/response";

function parseAdminUsernames() {
  const raw = process.env.ADMIN_USERNAMES ?? "manager,admin";
  return new Set(
    raw
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
  );
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return fail(res, "未授权，请先登录", 401);
  }

  const token = authHeader.slice("Bearer ".length).trim();

  try {
    const payload = verifyAccessToken(token);
    req.authUser = {
      id: Number(payload.sub),
      username: payload.username
    };
    return next();
  } catch {
    return fail(res, "Token 无效或已过期", 401);
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const username = req.authUser?.username;
  if (!username) {
    return fail(res, "未授权，请先登录", 401);
  }

  const adminUsers = parseAdminUsernames();
  if (!adminUsers.has(username)) {
    return fail(res, "无管理员权限", 403);
  }

  return next();
}
