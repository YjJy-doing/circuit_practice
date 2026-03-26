# 嵌入式与电路知识刷题网站

一个面向嵌入式系统与电路基础学习的全栈刷题平台，支持注册登录、验证码、防暴力尝试、题库练习、判题和个人中心统计。

## 文档导航

- 总体使用：本文件
- 前端文档：[client/README.md](client/README.md)
- 后端文档：[server/README.md](server/README.md)
- 运维与管理：[docs/OPERATIONS.md](docs/OPERATIONS.md)
- 排障手册：[docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)
- API 联调样例：[docs/API_QUICK_TEST.md](docs/API_QUICK_TEST.md)

## 功能概览

- 用户认证：用户名/密码注册登录、注册验证码、JWT 鉴权
- 安全防护：注册限流、登录失败限流、bcrypt 密码哈希
- 刷题能力：分页、筛选、搜索、Markdown 详情、即时判题
- 个人中心：总提交数、通过题目数、通过率、最近 5 条提交
- 后台管理：管理员用户管理、题库增删改查、密码重置

## 页面效果

![前台练习页与后台管理页效果图](docs/test.png)

说明：左侧为前台客户端页面（刷题与个人中心），右侧为服务端后台管理页面（用户与题库管理）。

## 技术栈

- 前端：React + TypeScript + Vite + TailwindCSS + Axios
- 后端：Node.js + Express + TypeScript
- 数据库：PostgreSQL
- ORM：Prisma

## 快速开始（推荐）

Windows 下直接双击或命令行执行：

```bat
start-all.bat
```

说明：脚本会自动清理 4000/5173 端口的旧进程，避免后端或前端因为旧进程占用而未更新。

启动成功后：

- 前台客户端页面：http://localhost:5173/
- 后台服务端页面：http://localhost:4000/admin/
- 后端健康检查：http://localhost:4000/api/health

停止全部服务：

```bat
stop-all.bat
```

## 手动启动（跨平台）

1) 准备环境变量

```bash
cp .env.example .env
```

2) 启动数据库

```bash
docker compose -p circuit up -d postgres
```

3) 初始化后端

```bash
cd server
npm install
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
```

4) 启动后端

```bash
cd server
npm run dev
```

5) 启动前端

```bash
cd client
npm install
npm run dev
```

## 环境变量说明

关键变量在 [.env.example](.env.example) 中提供：

- COMPOSE_PROJECT_NAME：Compose 项目名（建议固定为 `circuit`，避免受目录名变更影响）
- PORT：后端端口，默认 4000
- JWT_SECRET：JWT 签名密钥，必须配置
- DATABASE_URL：本机开发默认使用 localhost:5432
- VITE_API_BASE_URL：前端 API 基地址
- ADMIN_USERNAMES：管理员用户名白名单，逗号分隔（如 manager,admin）

说明：

- 本机运行 server 时，DATABASE_URL 推荐使用 localhost。
- 使用 docker compose 的 app 容器运行后端时，容器内会自动使用 postgres 作为数据库主机。

## 项目结构

```text
<project-root>/
  client/
  server/
  docs/
  docker-compose.yml
  .env.example
  start-all.bat
  stop-all.bat
```

## 管理建议

- 开发时避免重复启动多个后端进程，否则会出现端口占用（EADDRINUSE）。
- 若出现端口冲突，优先执行 stop-all.bat，再执行 start-all.bat。
- 每次更新 Prisma schema 后，重新执行 migrate 和 generate。

## 已知限制

- 验证码存储为进程内内存，仅适合单实例开发。
- 当前未接入自动化测试框架，建议后续补充单元测试与接口测试。
