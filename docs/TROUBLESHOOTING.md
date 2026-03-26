# 故障排查手册

## 1. 页面空白

现象：打开 `client/index.html` 是空白。

原因：Vite 项目不能直接双击 HTML 运行。

处理：

```bash
cd client
npm run dev
```

访问 `http://localhost:5173/`。

## 2. 验证码加载失败

先检查后端是否可用：

- 浏览器打开 `http://localhost:4000/api/health`
- 浏览器打开 `http://localhost:4000/api/auth/captcha`

若失败，按顺序检查：

1. 后端是否运行（`server` 目录执行 `npm run dev`）。
2. 前端环境变量 `VITE_API_BASE_URL` 是否为 `http://localhost:4000/api`。
3. 后端 `JWT_SECRET` 是否存在（根目录 `.env`）。

## 3. `JWT_SECRET is not configured`

原因：环境变量未加载。

处理：

1. 确保根目录存在 `.env`。
2. 确保 `.env` 中有 `JWT_SECRET`。
3. 在根目录执行 `start-all.bat`，或在 `server` 目录执行 `npm run dev`。

## 4. `EADDRINUSE :::4000`

原因：已有后端进程占用 4000 端口。

处理：

1. 执行 `stop-all.bat`。
2. 再执行 `start-all.bat`。
3. 避免重复打开多个后端窗口。

## 5. Docker 启动报 `.env not found`

原因：`docker compose` 读取不到根目录 `.env`。

处理：

```bash
copy .env.example .env
```

再执行：

```bash
docker compose -p circuit up -d postgres
```

## 6. Prisma 相关错误

### 6.1 `@prisma/client did not initialize yet`

处理：

```bash
cd server
npx prisma generate
```

### 6.2 `Environment variable not found: DATABASE_URL`

处理：

1. 检查根目录 `.env` 是否存在 `DATABASE_URL`。
2. 值建议为 `postgresql://postgres:postgres@localhost:5432/circuit_practice?schema=public`（本机开发）。

### 6.3 Windows 下 `EPERM`（Prisma generate）

可能是 DLL 被占用，建议：

1. 先关闭所有后端运行窗口。
2. 重新执行 `npx prisma generate`。
3. 必要时重启终端后重试。

## 7. 注册接口返回 500

优先检查：

1. 数据库迁移是否执行过（`npx prisma migrate deploy`）。
2. `JWT_SECRET` 是否已配置。
3. 是否使用了错误的 `DATABASE_URL` 主机名（本机应为 localhost）。

## 8. 一键脚本没有拉起某个窗口

当前脚本会先自动清理 4000/5173 端口上的旧进程，再拉起最新服务。

若窗口仍未出现，可按以下步骤排查：

1. 手动执行一次 `start-all.bat`，观察终端里是否有 npm 或 Prisma 报错。
2. 检查端口是否已监听：
	- 后端健康检查：`http://localhost:4000/api/health`
	- 前端页面：`http://localhost:5173/`
3. 若端口可访问但窗口缺失，可能是旧窗口标题被修改导致未匹配，可先执行 `stop-all.bat` 后重试。
