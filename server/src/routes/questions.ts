import { Request, Response, Router } from "express";
import { z } from "zod";
import { judgeAnswer } from "../lib/judge";
import { prisma } from "../lib/prisma";
import { fail, ok } from "../lib/response";
import { asyncHandler } from "../middlewares/asyncHandler";
import { requireAuth } from "../middlewares/auth";

type UserStatus = "unstarted" | "passed" | "attempted";

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(20).default(10),
  category: z.enum(["all", "embedded", "circuit", "mixed"]).default("all"),
  difficulty: z.enum(["all", "easy", "medium", "hard"]).default("all"),
  search: z.string().default("")
});

const idParamSchema = z.object({
  id: z.coerce.number().int().min(1)
});

const submitBodySchema = z.object({
  answer: z.unknown()
});

const questionRouter = Router();

questionRouter.use(requireAuth);

questionRouter.get(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return fail(res, "查询参数不合法", 400, parsed.error.flatten());
  }

  const userId = req.authUser?.id;
  if (!userId) {
    return fail(res, "未授权，请先登录", 401);
  }

  const { page, pageSize, category, difficulty, search } = parsed.data;

  const where = {
    ...(category !== "all" ? { category } : {}),
    ...(difficulty !== "all" ? { difficulty } : {}),
    ...(search.trim().length > 0
      ? {
          title: {
            contains: search.trim(),
            mode: "insensitive" as const
          }
        }
      : {})
  };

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
        category: true
      }
    })
  ]);

  const questionIds = questions.map((item: { id: number }) => item.id);

  const submissions =
    questionIds.length > 0
      ? await prisma.submission.findMany({
          where: {
            userId,
            questionId: { in: questionIds }
          },
          select: {
            questionId: true,
            isCorrect: true
          }
        })
      : [];

  const statusMap = new Map<number, UserStatus>();
  for (const submission of submissions) {
    const current = statusMap.get(submission.questionId);
    if (submission.isCorrect) {
      statusMap.set(submission.questionId, "passed");
      continue;
    }
    if (!current) {
      statusMap.set(submission.questionId, "attempted");
    }
  }

  const items = questions.map((question: { id: number; title: string; difficulty: string; category: string }) => ({
    ...question,
    userStatus: statusMap.get(question.id) ?? "unstarted"
  }));

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

    return ok(res, {
      items,
      pagination: {
        page,
        pageSize,
        total,
        totalPages
      }
    });
  })
);

questionRouter.get(
  "/:id",
  asyncHandler(async (req: Request, res: Response) => {
  const parsed = idParamSchema.safeParse(req.params);
  if (!parsed.success) {
    return fail(res, "题目 ID 非法", 400);
  }

  const userId = req.authUser?.id;
  if (!userId) {
    return fail(res, "未授权，请先登录", 401);
  }

  const question = await prisma.question.findUnique({
    where: { id: parsed.data.id },
    select: {
      id: true,
      title: true,
      content: true,
      difficulty: true,
      category: true,
      answerType: true,
      options: true
    }
  });

  if (!question) {
    return fail(res, "题目不存在", 404);
  }

  const userSubmissions = await prisma.submission.findMany({
    where: {
      userId,
      questionId: question.id
    },
    select: {
      isCorrect: true
    }
  });

  const userStatus: UserStatus = userSubmissions.some((item: { isCorrect: boolean }) => item.isCorrect)
    ? "passed"
    : userSubmissions.length > 0
      ? "attempted"
      : "unstarted";

    return ok(res, {
      ...question,
      userStatus
    });
  })
);

questionRouter.post(
  "/:id/submit",
  asyncHandler(async (req: Request, res: Response) => {
    const parsedParams = idParamSchema.safeParse(req.params);
    if (!parsedParams.success) {
      return fail(res, "题目 ID 非法", 400);
    }

    const parsedBody = submitBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
      return fail(res, "提交参数不合法", 400, parsedBody.error.flatten());
    }

    const userId = req.authUser?.id;
    if (!userId) {
      return fail(res, "未授权，请先登录", 401);
    }

    const question = await prisma.question.findUnique({
      where: { id: parsedParams.data.id },
      select: {
        id: true,
        answer: true,
        answerType: true
      }
    });

    if (!question) {
      return fail(res, "题目不存在", 404);
    }

    let judgeResult: { isCorrect: boolean; storedAnswer: string };
    try {
      judgeResult = judgeAnswer({
        answerType: question.answerType as "text" | "single_choice" | "multi_choice",
        standardAnswer: question.answer,
        submittedAnswer: parsedBody.data.answer
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "答案格式不正确";
      return fail(res, msg, 400);
    }

    const submission = await prisma.submission.create({
      data: {
        userId,
        questionId: question.id,
        answer: judgeResult.storedAnswer,
        isCorrect: judgeResult.isCorrect
      },
      select: {
        id: true,
        submittedAt: true,
        isCorrect: true
      }
    });

    const hasCorrect =
      judgeResult.isCorrect ||
      Boolean(
        await prisma.submission.findFirst({
          where: {
            userId,
            questionId: question.id,
            isCorrect: true
          },
          select: { id: true }
        })
      );

    return ok(res, {
      submission,
      isCorrect: judgeResult.isCorrect,
      userStatus: hasCorrect ? "passed" : "attempted"
    });
  })
);

export { questionRouter };
