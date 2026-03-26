import { Request, Response, Router } from "express";
import { z } from "zod";
import { hashPassword, isStrongPassword } from "../lib/password";
import { prisma } from "../lib/prisma";
import { fail, ok } from "../lib/response";
import { asyncHandler } from "../middlewares/asyncHandler";
import { requireAdmin, requireAuth } from "../middlewares/auth";

const answerTypeSchema = z.enum(["text", "single_choice", "multi_choice"]);

const userListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().default("")
});

const questionListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().default("")
});

const idParamSchema = z.object({
  id: z.coerce.number().int().min(1)
});

const resetPasswordBodySchema = z.object({
  password: z.string().min(8)
});

const questionBodySchema = z
  .object({
    title: z.string().min(2).max(200),
    content: z.string().min(2),
    difficulty: z.enum(["easy", "medium", "hard"]),
    category: z.enum(["embedded", "circuit", "mixed"]),
    answerType: answerTypeSchema,
    options: z.array(z.string().min(1)).optional(),
    answer: z.union([z.string(), z.number(), z.array(z.number().int().min(0))])
  })
  .superRefine((value, ctx) => {
    if (value.answerType === "text") {
      if (typeof value.answer !== "string" || value.answer.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "简答题答案必须是非空字符串",
          path: ["answer"]
        });
      }
      return;
    }

    if (!value.options || value.options.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "选择题至少需要2个选项",
        path: ["options"]
      });
      return;
    }

    if (value.answerType === "single_choice") {
      const answer = typeof value.answer === "number" ? value.answer : Number(value.answer);
      if (!Number.isInteger(answer) || answer < 0 || answer >= value.options.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "单选题答案必须是有效选项索引",
          path: ["answer"]
        });
      }
      return;
    }

    if (!Array.isArray(value.answer) || value.answer.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "多选题答案必须是非空索引数组",
        path: ["answer"]
      });
      return;
    }

    const hasInvalid = value.answer.some(
      (index) => !Number.isInteger(index) || index < 0 || index >= value.options!.length
    );
    if (hasInvalid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "多选题答案包含无效索引",
        path: ["answer"]
      });
    }
  });

function formatQuestionInput(input: z.infer<typeof questionBodySchema>) {
  if (input.answerType === "text") {
    return {
      ...input,
      answer: String(input.answer).trim(),
      options: undefined as string[] | undefined
    };
  }

  if (input.answerType === "single_choice") {
    const answerIndex = typeof input.answer === "number" ? input.answer : Number(input.answer);
    return {
      ...input,
      answer: String(answerIndex),
      options: input.options ?? []
    };
  }

  const uniqueSorted = [...new Set(input.answer as number[])].sort((a, b) => a - b);
  return {
    ...input,
    answer: JSON.stringify(uniqueSorted),
    options: input.options ?? []
  };
}

const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get(
  "/overview",
  asyncHandler(async (_req: Request, res: Response) => {
    const [userCount, questionCount, submissionCount] = await Promise.all([
      prisma.user.count(),
      prisma.question.count(),
      prisma.submission.count()
    ]);

    return ok(res, {
      status: "ok",
      serverTime: new Date().toISOString(),
      uptimeSec: Math.floor(process.uptime()),
      userCount,
      questionCount,
      submissionCount
    });
  })
);

adminRouter.get(
  "/users",
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = userListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return fail(res, "查询参数不合法", 400, parsed.error.flatten());
    }

    const { page, pageSize, search } = parsed.data;
    const keyword = search.trim();

    const where =
      keyword.length > 0
        ? {
            username: {
              contains: keyword,
              mode: "insensitive" as const
            }
          }
        : {};

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { id: "asc" },
        select: {
          id: true,
          username: true,
          createdAt: true,
          _count: {
            select: {
              submissions: true
            }
          }
        }
      })
    ]);

    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    return ok(res, {
      items: users.map((user) => ({
        id: user.id,
        username: user.username,
        createdAt: user.createdAt,
        submissionCount: user._count.submissions
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages
      }
    });
  })
);

adminRouter.patch(
  "/users/:id/password",
  asyncHandler(async (req: Request, res: Response) => {
    const parsedId = idParamSchema.safeParse(req.params);
    if (!parsedId.success) {
      return fail(res, "用户 ID 非法", 400);
    }

    const parsedBody = resetPasswordBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
      return fail(res, "请求参数不合法", 400, parsedBody.error.flatten());
    }

    if (!isStrongPassword(parsedBody.data.password)) {
      return fail(res, "密码至少 8 位，且必须包含字母和数字", 400);
    }

    const exists = await prisma.user.findUnique({
      where: { id: parsedId.data.id },
      select: { id: true }
    });

    if (!exists) {
      return fail(res, "用户不存在", 404);
    }

    const passwordHash = await hashPassword(parsedBody.data.password);
    await prisma.user.update({
      where: { id: parsedId.data.id },
      data: { password: passwordHash }
    });

    return ok(res, null, "密码已重置");
  })
);

adminRouter.delete(
  "/users/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const parsedId = idParamSchema.safeParse(req.params);
    if (!parsedId.success) {
      return fail(res, "用户 ID 非法", 400);
    }

    if (parsedId.data.id === req.authUser?.id) {
      return fail(res, "不能删除当前登录管理员", 400);
    }

    const exists = await prisma.user.findUnique({
      where: { id: parsedId.data.id },
      select: { id: true }
    });

    if (!exists) {
      return fail(res, "用户不存在", 404);
    }

    await prisma.user.delete({
      where: { id: parsedId.data.id }
    });

    return ok(res, null, "用户已删除");
  })
);

adminRouter.get(
  "/questions",
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = questionListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return fail(res, "查询参数不合法", 400, parsed.error.flatten());
    }

    const { page, pageSize, search } = parsed.data;
    const keyword = search.trim();

    const where =
      keyword.length > 0
        ? {
            title: {
              contains: keyword,
              mode: "insensitive" as const
            }
          }
        : {};

    const [total, questions] = await Promise.all([
      prisma.question.count({ where }),
      prisma.question.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { id: "asc" },
        select: {
          id: true,
          title: true,
          difficulty: true,
          category: true,
          answerType: true,
          createdAt: true
        }
      })
    ]);

    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    return ok(res, {
      items: questions,
      pagination: {
        page,
        pageSize,
        total,
        totalPages
      }
    });
  })
);

adminRouter.get(
  "/questions/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const parsedId = idParamSchema.safeParse(req.params);
    if (!parsedId.success) {
      return fail(res, "题目 ID 非法", 400);
    }

    const question = await prisma.question.findUnique({
      where: { id: parsedId.data.id },
      select: {
        id: true,
        title: true,
        content: true,
        difficulty: true,
        category: true,
        answerType: true,
        answer: true,
        options: true,
        createdAt: true
      }
    });

    if (!question) {
      return fail(res, "题目不存在", 404);
    }

    return ok(res, question);
  })
);

adminRouter.post(
  "/questions",
  asyncHandler(async (req: Request, res: Response) => {
    const parsedBody = questionBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
      return fail(res, "请求参数不合法", 400, parsedBody.error.flatten());
    }

    const normalized = formatQuestionInput(parsedBody.data);

    const created = await prisma.question.create({
      data: {
        title: normalized.title,
        content: normalized.content,
        difficulty: normalized.difficulty,
        category: normalized.category,
        answerType: normalized.answerType,
        answer: normalized.answer,
        options: normalized.options
      },
      select: {
        id: true,
        title: true,
        difficulty: true,
        category: true,
        answerType: true
      }
    });

    return ok(res, created, "题目已创建", 201);
  })
);

adminRouter.put(
  "/questions/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const parsedId = idParamSchema.safeParse(req.params);
    if (!parsedId.success) {
      return fail(res, "题目 ID 非法", 400);
    }

    const parsedBody = questionBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
      return fail(res, "请求参数不合法", 400, parsedBody.error.flatten());
    }

    const exists = await prisma.question.findUnique({
      where: { id: parsedId.data.id },
      select: { id: true }
    });

    if (!exists) {
      return fail(res, "题目不存在", 404);
    }

    const normalized = formatQuestionInput(parsedBody.data);

    const updated = await prisma.question.update({
      where: { id: parsedId.data.id },
      data: {
        title: normalized.title,
        content: normalized.content,
        difficulty: normalized.difficulty,
        category: normalized.category,
        answerType: normalized.answerType,
        answer: normalized.answer,
        options: normalized.options
      },
      select: {
        id: true,
        title: true,
        difficulty: true,
        category: true,
        answerType: true
      }
    });

    return ok(res, updated, "题目已更新");
  })
);

adminRouter.delete(
  "/questions/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const parsedId = idParamSchema.safeParse(req.params);
    if (!parsedId.success) {
      return fail(res, "题目 ID 非法", 400);
    }

    const exists = await prisma.question.findUnique({
      where: { id: parsedId.data.id },
      select: { id: true }
    });

    if (!exists) {
      return fail(res, "题目不存在", 404);
    }

    await prisma.question.delete({
      where: { id: parsedId.data.id }
    });

    return ok(res, null, "题目已删除");
  })
);

export { adminRouter };
