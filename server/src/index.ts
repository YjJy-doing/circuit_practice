import dotenv from "dotenv";
import path from "path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { NextFunction, Request, Response } from "express";
import { authRouter } from "./routes/auth";
import { adminRouter } from "./routes/admin";
import { questionRouter } from "./routes/questions";
import { userRouter } from "./routes/users";
import { prisma } from "./lib/prisma";
import { fail, ok } from "./lib/response";

// Load server/.env first, then fallback to root .env for workspace-level runs.
dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

const app = express();
const port = Number(process.env.PORT ?? 4000);

app.use(helmet());
app.use(cors());
app.use(express.json());

const adminPageDir = path.resolve(process.cwd(), "public", "admin");
app.use("/admin", express.static(adminPageDir));

app.get("/api/health", (_req, res) => {
  return ok(res, { status: "ok" });
});

app.use("/api/auth", authRouter);
app.use("/api/admin", adminRouter);
app.use("/api/questions", questionRouter);
app.use("/api/users", userRouter);

app.use("/api", (_req, res) => {
  return fail(res, "资源不存在", 404);
});

app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (res.headersSent) {
    return _next(error);
  }

  console.error(error);
  return fail(res, "服务器内部错误", 500);
});

const server = app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});

async function shutdown() {
  await prisma.$disconnect();
  server.close();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
