/**
 * Admin authentication contract types.
 *
 * API Doc Reference: FRONTEND_API_INTEGRATION.md §1.4 (JWT), §4 "POST /api/v1/admin/auth/*",
 * schemas `Token`, `AccessToken`, `LoginHistory`, `IPLocation`, `LoginDevice`.
 */
import type { IsoDateTime } from "./common.types";

/** Body of `POST /api/v1/admin/auth/login`. */
export interface LoginRequest {
  username: string;
  password: string;
}

/**
 * Response of `POST /api/v1/admin/auth/login` (schema `Token`).
 * NOTE: no `expires_in`, profile or role are returned — expiry must be read from the JWT `exp` claim.
 * Default lifetimes: access 900 s, refresh 2 592 000 s (configurable server-side).
 */
export interface TokenPair {
  access_token: string;
  refresh_token: string;
}

/** Response of `POST /api/v1/admin/auth/refresh` (schema `AccessToken`). The refresh token is NOT rotated. */
export interface AccessTokenResponse {
  access_token: string;
}

/** Body of `POST /api/v1/admin/auth/change-password`. */
export interface ChangePasswordRequest {
  /** Current password, min length 1. */
  current_password: string;
  /** 12–256 chars, must contain lowercase, uppercase, digit and special character. */
  new_password: string;
}

/** Approximate MaxMind location snapshot taken at login time (not GPS). */
export interface IpLocation {
  country: string | null;
  country_code: string | null;
  region: string | null;
  city: string | null;
}

export type LoginDeviceType = "desktop" | "mobile" | "tablet" | "bot" | "unknown";

/** Device inferred from the stored User-Agent (may be spoofed). */
export interface LoginDevice {
  type: LoginDeviceType;
  brand: string | null;
  model: string | null;
  os: string | null;
  os_version: string | null;
  browser: string | null;
  browser_version: string | null;
}

/**
 * One item of `GET /api/v1/admin/auth/login-history` (20 most recent successful logins).
 * `location` may be an object, the literal string `"Unknow"` (sic — backend fallback) or `null`.
 */
export interface LoginHistoryEntry {
  id: number;
  ip_address: string | null;
  user_agent: string | null;
  location: IpLocation | string | null;
  device: LoginDevice | null;
  created_at: IsoDateTime;
}
