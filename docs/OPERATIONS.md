# 运行与管理手册

本文档面向项目维护者，说明启动、停止、升级和日常运维建议。

## 1. 运行模式

- 开发模式（推荐）：前后端在主机运行，数据库在 Docker 运行。
- 容器模式：通过 docker compose 启动 postgres + app（适合统一环境验证）。

## 2. 开发模式标准流程

1. 在仓库根目录准备 `.env`（可从 `.env.example` 复制）。
2. 执行 `start-all.bat` 一键启动。
3. 使用完成后执行 `stop-all.bat` 一键停止。

## 3. 手动管理命令

数据库：

```bash
docker compose -p circuit up -d postgres
docker compose -p circuit ps
docker compose -p circuit down
```

服务端：

```bash
cd server
npm run dev
npm run build
npm run lint
```

前端：

```bash
cd client
npm run dev
npm run build
npm run lint
```

## 4. 数据库变更管理

当 Prisma schema 变化后：

```bash
cd server
npx prisma generate
npx prisma migrate dev --name <migration_name>
```

在部署或统一环境执行迁移：

```bash
cd server
npx prisma migrate deploy
```

重新初始化题库：

```bash
cd server
npx prisma db seed
```

## 5. 环境变量管理

推荐维护根目录 `.env`：

- `PORT`：后端端口
- `COMPOSE_PROJECT_NAME`：Compose 项目名，建议固定为 `circuit`
- `JWT_SECRET`：鉴权密钥，生产环境必须替换
- `DATABASE_URL`：本机开发建议 `localhost:5432`
- `VITE_API_BASE_URL`：前端 API 地址

注意：

- docker compose 的 app 容器会自动覆盖 `DATABASE_URL` 到 `postgres` 主机。
- 本机运行 server 时，若使用 `postgres` 主机名会连接失败。

## 6. 日常检查清单

每次发布或提交前建议执行：

```bash
cd server && npm run build && npm run lint
cd ../client && npm run build && npm run lint
```

接口可用性检查：

- `GET /api/health`
- `GET /api/auth/captcha`

## 7. 安全建议

- 生产环境必须修改默认 `JWT_SECRET`。
- 不要在公共仓库提交真实 `.env`。
- 建议将验证码存储从进程内内存迁移到 Redis。
- 建议增加 API 网关或反向代理层做更细粒度限流。

## 8. 备份建议

- PostgreSQL 使用 volume 持久化，升级前建议导出数据库。
- 迁移前保留 migration 与 schema 版本一致性。
- 批量导入或结构变更前先在测试环境演练。
