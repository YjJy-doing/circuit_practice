# Server 使用文档

本目录是后端服务（Node.js + Express + TypeScript + Prisma + PostgreSQL），提供认证、题库、判题与个人中心接口。

启动说明：

推荐一键启动（Windows）：

1. 在仓库根目录双击 `start-all.bat`。
2. 脚本会自动完成：检查 `.env`、启动数据库、迁移和 seed、拉起前后端。
  - 若 4000/5173 已被旧进程占用，脚本会自动释放端口并拉起最新进程。
3. 启动后访问：
  - 客户端页面（练习端）：`http://localhost:5173/`
  - 服务端管理页面（后台端）：`http://localhost:4000/admin/`
  - 健康检查 API：`http://localhost:4000/api/health`（给系统探活，不是管理页面）
4. 停止时双击 `stop-all.bat`。

手动启动（跨平台）：

1. 在仓库根目录执行 `docker compose -p circuit up -d postgres`。
2. 在 `server` 目录执行 `npm run dev`。
3. 新开终端在 `client` 目录执行 `npm run dev`。

如果只想重置题库到最新 100 道选择题：

1. 在 `server` 目录执行 `npm run prisma:seed`。
2. 该脚本会自动读取 `server/.env`，并回退读取根目录 `.env`。




相关文档：

- 项目总览：[../README.md](../README.md)
- 运维管理：[../docs/OPERATIONS.md](../docs/OPERATIONS.md)
- 故障排查：[../docs/TROUBLESHOOTING.md](../docs/TROUBLESHOOTING.md)

## 1. 环境要求

- Node.js 18+
- npm 9+
- PostgreSQL 14+（或使用仓库根目录 `docker-compose.yml` 启动）

## 2. 安装依赖

```bash
npm install
```

## 3. 环境变量

服务端依赖仓库根目录 `.env`，至少需要以下配置：

```bash
PORT=4000
JWT_SECRET=replace-with-a-strong-secret
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/circuit_practice?schema=public
ADMIN_USERNAMES=manager,admin
```

如果通过 Docker Compose 启动数据库，`DATABASE_URL` 主机名通常使用 `postgres`（容器网络内）。

补充：

- 项目启动时会优先读取 `server/.env`，并回退读取根目录 `.env`。
- 推荐直接维护根目录 `.env`，与一键脚本保持一致。

## 4. 初始化数据库

```bash
npx prisma generate
npx prisma migrate dev
npx prisma db seed
```

## 5. 启动服务

开发模式：

```bash
npm run dev
```

生产构建：

```bash
npm run build
npm run start
```

默认地址：

- `http://localhost:4000`

健康检查：

- `GET /api/health`

## 6. 代码质量检查

```bash
npm run lint
```

## 7. 核心接口

统一响应结构：

```json
{ "success": true, "data": {}, "message": "" }
```

认证：

- `GET /api/auth/captcha`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

题库：

- `GET /api/questions`
- `GET /api/questions/:id`
- `POST /api/questions/:id/submit`

用户：

- `GET /api/users/me/profile`

后台管理（需要管理员权限）：

- `GET /api/admin/overview`
- `GET /api/admin/users`
- `PATCH /api/admin/users/:id/password`
- `DELETE /api/admin/users/:id`
- `GET /api/admin/questions`
- `GET /api/admin/questions/:id`
- `POST /api/admin/questions`
- `PUT /api/admin/questions/:id`
- `DELETE /api/admin/questions/:id`

除验证码、注册、登录外，其余接口都需要 `Authorization: Bearer <token>`。
管理员接口额外要求登录用户名在 `ADMIN_USERNAMES` 配置中。

说明：

- 前台与后台已分离：
  - 前台客户端页面：`http://localhost:5173/`
  - 后台服务端页面：`http://localhost:4000/admin/`
- 健康状态已经并入 `GET /api/admin/overview` 返回结果中的 `status`、`serverTime`、`uptimeSec` 字段。
- `GET /api/health` 仍保留，用于 Docker/K8s/监控系统做无鉴权探活。

## 8. 安全与限制

- 注册限流：每 IP 每小时最多 3 次
- 登录失败限流：每 IP 每小时最多 10 次
- 密码使用 bcrypt 哈希
- 验证码存储在进程内内存（适合单实例开发）

## 9. 目录结构

```text
server/
  src/
    index.ts                # 应用入口
    routes/
      auth.ts               # 认证接口
      questions.ts          # 题库与提交接口
      users.ts              # 用户个人中心接口
    lib/
      judge.ts              # 判题逻辑
      jwt.ts                # JWT 签发与校验
      captchaStore.ts       # 验证码存储
  prisma/
    schema.prisma           # 数据库模型
    seed.ts                 # 题库初始化脚本
```

## 10. 常见问题

1. 启动时报 `JWT_SECRET is not configured`
   - 检查 `.env` 是否包含 `JWT_SECRET`。

2. Prisma 无法连接数据库
   - 确认 `DATABASE_URL`、数据库端口、用户名密码正确。
   - 若用 Docker，确认 `postgres` 容器状态正常。

3. 注册/登录被限流
   - 触发限流后等待窗口期结束再试。

4. `EADDRINUSE: address already in use :::4000`
  - 说明已有后端进程占用 4000 端口。
  - 先执行 `..\stop-all.bat`，再执行 `..\start-all.bat`。

5. 执行 `npm run prisma:seed` 报 `Environment variable not found: DATABASE_URL`
  - 先确认根目录 `.env` 中存在 `DATABASE_URL`。
  - 需要在 `server` 目录下执行命令。
  - 若仍失败，先执行一次 `start-all.bat` 让数据库和环境就绪后再重试。

6. 浏览器打开 `http://localhost:4000/api/health` 一直是 `{"success":true,"data":{"status":"ok"}}`
  - 这是正常现象，说明后端服务在线。
  - `health` 接口是最小健康检查接口，固定返回该结构。
  - 若前端仍感觉“没反应”，请继续检查：
    - 是否已登录（题库接口需要 Bearer Token）。
    - 浏览器本地存储 token 是否失效（退出重登一次）。
    - 后端控制台是否有 `/api/questions`、`/api/auth/*` 的报错日志。
