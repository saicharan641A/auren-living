import { apiRequest } from "./api";
import type { CartDTO, MergeSkippedItem } from "./cart-api";

export interface PublicUserDTO {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  studioName?: string;
  role: "customer" | "admin";
}

export interface AuthCartMergeSummary {
  merged: boolean;
  addedCount: number;
  updatedCount: number;
  skippedItems?: MergeSkippedItem[];
  cart?: CartDTO;
  retryRequired?: boolean;
}

export interface AuthSessionResponse {
  user: PublicUserDTO;
  cartMerge?: AuthCartMergeSummary;
}

export interface RegisterCustomerPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone?: string;
  studioName?: string;
}

export interface LoginCustomerPayload {
  email: string;
  password: string;
}

export async function registerCustomer(
  payload: RegisterCustomerPayload
): Promise<AuthSessionResponse> {
  return apiRequest<AuthSessionResponse>("/auth/register", {
    method: "POST",
    body: payload,
  });
}

export async function loginCustomer(
  payload: LoginCustomerPayload
): Promise<AuthSessionResponse> {
  return apiRequest<AuthSessionResponse>("/auth/login", {
    method: "POST",
    body: payload,
  });
}

export async function refreshCustomerSession(): Promise<{ refreshed: boolean }> {
  return apiRequest<{ refreshed: boolean }>("/auth/refresh", {
    method: "POST",
  });
}

export async function logoutCustomer(allDevices = false): Promise<void> {
  await apiRequest<unknown>("/auth/logout", {
    method: "POST",
    body: { allDevices },
  });
}

export async function fetchCurrentCustomer(
  signal?: AbortSignal
): Promise<{ user: PublicUserDTO }> {
  return apiRequest<{ user: PublicUserDTO }>("/auth/me", {
    method: "GET",
    signal,
  });
}
