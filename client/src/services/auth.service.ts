
import { apiRequest } from "./api";

import type {
  LoginInput,
  SignupInput,
  AuthResponse,
  MeResponse,
} from "../types/auth";

export function login(
  input: LoginInput
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>(
    "/auth/login",
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
}

export function signup(
  input: SignupInput
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>(
    "/auth/signup",
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
}

export function fetchCurrentUser(
  token: string,
  signal?: AbortSignal
): Promise<MeResponse> {
  return apiRequest<MeResponse>(
    "/auth/me",
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal,
    }
  );
}
