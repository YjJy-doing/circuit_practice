import jwt from "jsonwebtoken";
import { z } from "zod";

const EXPIRES_IN = "7d";

const tokenPayloadSchema = z.object({
  sub: z.union([z.string(), z.number()]),
  username: z.string(),
  iat: z.number(),
  exp: z.number()
});

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }
  return secret;
}

export function signAccessToken(userId: number, username: string) {
  return jwt.sign({ sub: userId, username }, getJwtSecret(), {
    expiresIn: EXPIRES_IN
  });
}

export function verifyAccessToken(token: string) {
  const decoded = jwt.verify(token, getJwtSecret());
  const parsed = tokenPayloadSchema.safeParse(decoded);

  if (!parsed.success) {
    throw new Error("Invalid token payload");
  }

  return {
    ...parsed.data,
    sub: Number(parsed.data.sub)
  };
}
