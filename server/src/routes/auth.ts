import { Request, Response, Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { createMathCaptcha, verifyAndConsumeCaptcha } from "../lib/captchaStore";
import { signAccessToken } from "../lib/jwt";
import { comparePassword, hashPassword, isStrongPassword } from "../lib/password";
import { prisma } from "../lib/prisma";
import { fail, ok } from "../lib/response";
import { asyncHandler } from "../middlewares/asyncHandler";
import { requireAuth } from "../middlewares/auth";

const USERNAME_REGEX = /^[A-Za-z0-9_]{3,20}$/;

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "注册次数过多，请 1 小时后再试" }
});

const loginLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { success: false, message: "登录失败次数过多，请 1 小时后再试" }
});

const registerSchema = z.object({
  username: z.string(),
  password: z.string(),
  captchaId: z.string(),
  answer: z.string()
});

const loginSchema = z.object({
  username: z.string(),
  password: z.string()
});

const authRouter = Router();

authRouter.get("/captcha", (_req: Request, res: Response) => {
  const captcha = createMathCaptcha();
  return ok(res, captcha);
});

authRouter.post("/register", registerLimiter, asyncHandler(async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return fail(res, "请求参数不合法", 400, parsed.error.flatten());
  }

  const { username, password, captchaId, answer } = parsed.data;

  if (!USERNAME_REGEX.test(username)) {
    return fail(res, "用户名需为 3~20 位字母、数字或下划线", 400);
  }

  if (!isStrongPassword(password)) {
    return fail(res, "密码至少 8 位，且必须包含字母和数字", 400);
  }

  const captchaValid = verifyAndConsumeCaptcha(captchaId, answer);
  if (!captchaValid) {
    return fail(res, "验证码错误或已过期", 400);
  }

  const exists = await prisma.user.findUnique({
    where: { username }
  });
  if (exists) {
    return fail(res, "用户名已存在", 409);
  }

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({
    data: {
      username,
      password: passwordHash
    },
    select: {
      id: true,
      username: true,
      createdAt: true
    }
  });

  const token = signAccessToken(user.id, user.username);

    return ok(
      res,
      {
        token,
        user
      },
      "注册成功",
      201
    );
  })
);

authRouter.post("/login", loginLimiter, asyncHandler(async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return fail(res, "请求参数不合法", 400, parsed.error.flatten());
  }

  const { username, password } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { username }
  });

  if (!user) {
    return fail(res, "用户名或密码错误", 401);
  }

  const isPasswordCorrect = await comparePassword(password, user.password);
  if (!isPasswordCorrect) {
    return fail(res, "用户名或密码错误", 401);
  }

  const token = signAccessToken(user.id, user.username);

    return ok(res, {
      token,
      user: {
        id: user.id,
        username: user.username,
        createdAt: user.createdAt
      }
    });
  })
);

authRouter.get("/me", requireAuth, (req: Request, res: Response) => {
  return ok(res, {
    id: req.authUser?.id,
    username: req.authUser?.username
  });
});

export { authRouter };
