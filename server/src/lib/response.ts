import { Response } from "express";

type ApiPayload = {
  success: boolean;
  data?: unknown;
  message?: string;
};

export function ok(res: Response, data?: unknown, message?: string, status = 200) {
  const payload: ApiPayload = { success: true };
  if (data !== undefined) payload.data = data;
  if (message) payload.message = message;
  return res.status(status).json(payload);
}

export function fail(res: Response, message: string, status = 400, data?: unknown) {
  const payload: ApiPayload = { success: false, message };
  if (data !== undefined) payload.data = data;
  return res.status(status).json(payload);
}
