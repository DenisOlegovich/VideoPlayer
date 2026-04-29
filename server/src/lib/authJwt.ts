import type { Request, RequestHandler, Response } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "dev-jwt-secret-change-in-production";

export function signUserToken(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "14d" });
}

export function verifyUserToken(token: string): { sub: string } | null {
  try {
    const p = jwt.verify(token, JWT_SECRET);
    if (typeof p === "object" && p && "sub" in p && typeof (p as { sub: unknown }).sub === "string") {
      return { sub: (p as { sub: string }).sub };
    }
    return null;
  } catch {
    return null;
  }
}

export function getBearer(req: Request): string | null {
  const h = req.headers.authorization;
  if (!h?.startsWith("Bearer ")) return null;
  return h.slice(7);
}

export type AuthedRequest = Request & { userId?: string };

export const requireAuth: RequestHandler = (req, res, next) => {
  const t = getBearer(req);
  if (!t) {
    res.status(401).json({ error: "Требуется вход" });
    return;
  }
  const p = verifyUserToken(t);
  if (!p) {
    res.status(401).json({ error: "Недействительный токен" });
    return;
  }
  (req as AuthedRequest).userId = p.sub;
  next();
};

export const optionalAuth: RequestHandler = (req, _res, next) => {
  const t = getBearer(req);
  if (t) {
    const p = verifyUserToken(t);
    if (p) (req as AuthedRequest).userId = p.sub;
  }
  next();
};
