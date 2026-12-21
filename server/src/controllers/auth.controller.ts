import type { Request, Response } from "express";

import {
  signup,
  login,
  AuthError,
} from "../services/auth.service.js";

import {
  signupSchema,
  loginSchema,
} from "../validators/auth.validator.js";

export async function signupController(
  req: Request,
  res: Response
) {
  const result = signupSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      error: "Invalid signup data",
      details: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  try {
    const response = await signup(result.data);

    return res.status(201).json(response);
  } catch (error) {
    if (error instanceof AuthError) {
      return res.status(error.statusCode).json({
        error: error.message,
      });
    }

    console.error("Unexpected signup error");

    return res.status(500).json({
      error: "Internal server error",
    });
  }
}

export async function loginController(
  req: Request,
  res: Response
) {
  const result = loginSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      error: "Invalid login data",
      details: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  try {
    const response = await login(result.data);

    return res.status(200).json(response);
  } catch (error) {
    if (error instanceof AuthError) {
      return res.status(error.statusCode).json({
        error: error.message,
      });
    }

    console.error("Unexpected login error");

    return res.status(500).json({
      error: "Internal server error",
    });
  }
}