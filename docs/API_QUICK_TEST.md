# API 快速联调样例

本文件提供最小联调步骤，便于验证后端核心链路。

前置条件：

- 后端运行在 `http://localhost:4000`
- 数据库已迁移并完成 seed

## 1. 健康检查

```http
GET /api/health
```

期望：

```json
{"success":true,"data":{"status":"ok"}}
```

## 2. 获取验证码

```http
GET /api/auth/captcha
```

返回示例：

```json
{
  "success": true,
  "data": {
    "captchaId": "uuid",
    "question": "8 + 3 = ?"
  }
}
```

## 3. 注册

```http
POST /api/auth/register
Content-Type: application/json

{
  "username": "embedded_user_01",
  "password": "abc12345",
  "captchaId": "<from step 2>",
  "answer": "11"
}
```

成功后得到 `token`。

## 4. 登录

```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "embedded_user_01",
  "password": "abc12345"
}
```

## 5. 拉取题目列表

```http
GET /api/questions?page=1&pageSize=10
Authorization: Bearer <token>
```

## 6. 题目详情

```http
GET /api/questions/1
Authorization: Bearer <token>
```

## 7. 提交答案

简答题：

```http
POST /api/questions/1/submit
Authorization: Bearer <token>
Content-Type: application/json

{
  "answer": "你的答案"
}
```

单选题：

```json
{ "answer": 1 }
```

多选题：

```json
{ "answer": [0, 2, 3] }
```

## 8. 获取个人中心

```http
GET /api/users/me/profile
Authorization: Bearer <token>
```
