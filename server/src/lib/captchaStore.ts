import crypto from "crypto";

type CaptchaRecord = {
  answer: string;
  expiresAt: number;
};

const CAPTCHA_TTL_MS = 5 * 60 * 1000;
const captchaStore = new Map<string, CaptchaRecord>();

function cleanup() {
  const now = Date.now();
  for (const [captchaId, record] of captchaStore.entries()) {
    if (record.expiresAt <= now) {
      captchaStore.delete(captchaId);
    }
  }
}

export function createMathCaptcha() {
  cleanup();
  const left = Math.floor(Math.random() * 10);
  const right = Math.floor(Math.random() * 10);
  const captchaId = crypto.randomUUID();
  const answer = String(left + right);

  captchaStore.set(captchaId, {
    answer,
    expiresAt: Date.now() + CAPTCHA_TTL_MS
  });

  return {
    captchaId,
    question: `${left} + ${right} = ?`
  };
}

export function verifyAndConsumeCaptcha(captchaId: string, answer: string) {
  cleanup();
  const record = captchaStore.get(captchaId);
  if (!record) {
    return false;
  }

  const isValid = record.answer === answer.trim();
  if (isValid) {
    captchaStore.delete(captchaId);
  }

  return isValid;
}
