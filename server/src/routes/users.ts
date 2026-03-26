import { Request, Response, Router } from "express";
import { prisma } from "../lib/prisma";
import { ok } from "../lib/response";
import { asyncHandler } from "../middlewares/asyncHandler";
import { requireAuth } from "../middlewares/auth";

const userRouter = Router();

userRouter.use(requireAuth);

userRouter.get(
  "/me/profile",
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.authUser?.id as number;

    const [user, totalSubmissions, passedQuestionGroups, recentSubmissions] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          username: true,
          createdAt: true
        }
      }),
      prisma.submission.count({
        where: { userId }
      }),
      prisma.submission.groupBy({
        by: ["questionId"],
        where: {
          userId,
          isCorrect: true
        }
      }),
      prisma.submission.findMany({
        where: { userId },
        orderBy: { submittedAt: "desc" },
        take: 5,
        select: {
          id: true,
          submittedAt: true,
          isCorrect: true,
          question: {
            select: {
              id: true,
              title: true
            }
          }
        }
      })
    ]);

    const passedQuestions = passedQuestionGroups.length;
    const passRate =
      totalSubmissions === 0 ? 0 : Number(((passedQuestions / totalSubmissions) * 100).toFixed(2));

    return ok(res, {
      username: user?.username ?? req.authUser?.username,
      createdAt: user?.createdAt,
      totalSubmissions,
      passedQuestions,
      passRate,
      recentSubmissions: recentSubmissions.map((item: {
        id: number;
        submittedAt: Date;
        isCorrect: boolean;
        question: { id: number; title: string };
      }) => ({
        id: item.id,
        submittedAt: item.submittedAt,
        isCorrect: item.isCorrect,
        questionId: item.question.id,
        questionTitle: item.question.title
      }))
    });
  })
);

export { userRouter };
