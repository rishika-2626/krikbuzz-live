import "dotenv/config";
import jwt from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error("A strong JWT_SECRET is required");
}

const JWT_EXPIRES_IN = (
  process.env.JWT_EXPIRES_IN || "7d"
) as SignOptions["expiresIn"];

export interface TokenPayload {
  userId: string;
  role: "FAN" | "ADMIN";
}

export function generateToken(
  payload: TokenPayload
): string {
  return jwt.sign(payload, JWT_SECRET!, {
    algorithm: "HS256",
    expiresIn: JWT_EXPIRES_IN,
  });
}

export function verifyToken(
  token: string
): TokenPayload {
  const decoded = jwt.verify(token, JWT_SECRET!, {
    algorithms: ["HS256"],
  });

  if (
    typeof decoded === "string" ||
    typeof decoded.userId !== "string" ||
    !["FAN", "ADMIN"].includes(decoded.role)
  ) {
    throw new Error("Invalid token payload");
  }

  return {
    userId: decoded.userId,
    role: decoded.role,
  };
}