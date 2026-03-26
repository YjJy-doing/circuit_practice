# Client 使用文档

本目录是前端应用（React + TypeScript + Vite + TailwindCSS），用于完成用户登录/注册、题目练习、提交判题与个人中心展示。

相关文档：

- 项目总览：[../README.md](../README.md)
- 运维管理：[../docs/OPERATIONS.md](../docs/OPERATIONS.md)
- 故障排查：[../docs/TROUBLESHOOTING.md](../docs/TROUBLESHOOTING.md)

## 1. 环境要求

- Node.js 18+
- npm 9+

## 2. 安装依赖

```bash
npm install
```

## 3. 环境变量

前端通过 `VITE_API_BASE_URL` 访问后端接口。

推荐在仓库根目录 `.env` 中配置：

```bash
VITE_API_BASE_URL=http://localhost:4000/api
```

如需在 `client` 内单独配置，也可创建 `client/.env.local`：

```bash
VITE_API_BASE_URL=http://localhost:4000/api
```

## 4. 启动开发环境

```bash
npm run dev
```

默认地址：

- `http://localhost:5173`

Windows 一键启动（推荐）：

```bat
..\start-all.bat
```

## 5. 生产构建与预览

```bash
npm run build
npm run preview
```

## 6. 代码质量检查

```bash
npm run lint
```

## 7. 功能说明

- 登录 / 注册（注册包含算术验证码）
- 题库分页、筛选（领域/难度）、标题搜索
- 题目详情 Markdown 渲染
- 简答题 / 单选题 / 多选题提交
- 个人中心统计：总提交、通过题数、通过率、最近 5 次提交

## 8. 目录结构

```text
client/
  src/
    App.tsx            # 主页面逻辑（认证 + 刷题 + 个人中心）
    lib/api.ts         # Axios 实例与 token 注入
    types/api.ts       # 前后端数据类型定义
    index.css          # Tailwind 入口与基础样式
```

## 9. 常见问题

1. 页面无法请求后端接口
   - 检查 `VITE_API_BASE_URL` 是否指向正确后端地址。
   - 确认后端服务已启动并监听对应端口。

2. 登录后立即掉线
   - 检查浏览器 LocalStorage 中 `circuit_token` 是否被写入。
   - 确认后端 `JWT_SECRET` 已正确配置。

3. 构建报类型错误
   - 先执行 `npm install`，再执行 `npm run build`。
   - 若依然失败，清理依赖后重装：删除 `node_modules` 与锁文件后重新安装。

4. 打开 `client/index.html` 是空白页
   - 前端是 Vite 应用，不能直接双击 HTML 文件。
   - 需通过 `npm run dev` 后访问 `http://localhost:5173/`。
