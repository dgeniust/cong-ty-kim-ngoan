/**
 * Error normalization for every API call (server and browser).
 *
 * API Doc Reference: FRONTEND_API_INTEGRATION.md §6 "Lỗi và xử lý FE".
 *
 * Every failure — HTTP error envelope, non-JSON body, CORS/network failure, timeout or
 * user abort — is converted into a single {@link ApiError} shape so UI code can branch on
 * `error.code` and always display `error.message` (+ `requestId` for support).
 * Network failures are never disguised as 401/409 (§6.2).
 */
import type { ApiErrorBody, KnownErrorCode } from "@/types/api";

export type ApiErrorCode = KnownErrorCode | (string & {});

export class ApiError extends Error {
  /** HTTP status, or `0` for network/timeout/abort failures (no HTTP response). */
  readonly status: number;
  readonly code: ApiErrorCode;
  /** Value of the `X-Request-ID` header or `request_id` field, kept for support tickets. */
  readonly requestId: string | null;
  /** Raw `details` from 422 responses (may be a string or an object). */
  readonly details?: unknown;

  constructor(init: { status: number; code: ApiErrorCode; message: string; requestId?: string | null; details?: unknown }) {
    super(init.message);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.requestId = init.requestId ?? null;
    this.details = init.details;
  }

  /** Plain JSON form, safe to send from a Route Handler to the browser. */
  toJSON(): ApiErrorBody {
    return { message: this.message, error_code: this.code, request_id: this.requestId, details: this.details };
  }
}

/** Type guard: `true` when `value` is an {@link ApiError}. */
export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/** Vietnamese fallback messages used when the backend body has no usable `message`. */
const FALLBACK_MESSAGES: Partial<Record<KnownErrorCode, string>> = {
  NETWORK_ERROR: "Không kết nối được máy chủ. Vui lòng kiểm tra mạng và thử lại.",
  TIMEOUT: "Máy chủ phản hồi quá lâu. Vui lòng thử lại.",
  ABORTED: "Yêu cầu đã bị huỷ.",
  SESSION_EXPIRED: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  AUTH_REQUIRED: "Bạn cần đăng nhập để tiếp tục.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  NOT_FOUND: "Không tìm thấy dữ liệu.",
  TOO_MANY_REQUESTS: "Bạn thao tác quá nhanh. Vui lòng chờ một lát rồi thử lại.",
  INTERNAL_ERROR: "Hệ thống đang gặp sự cố. Vui lòng thử lại sau.",
  CSRF_REJECTED: "Yêu cầu không hợp lệ (CSRF). Vui lòng tải lại trang.",
  UNKNOWN_ERROR: "Đã có lỗi xảy ra. Vui lòng thử lại.",
};

const STATUS_TO_CODE: Record<number, KnownErrorCode> = {
  400: "BAD_REQUEST",
  401: "AUTH_REQUIRED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  405: "METHOD_NOT_ALLOWED",
  413: "REQUEST_ENTITY_TOO_LARGE",
  415: "UNSUPPORTED_MEDIA_TYPE",
  422: "VALIDATION_ERROR",
  429: "TOO_MANY_REQUESTS",
  500: "INTERNAL_ERROR",
};

/** Vietnamese message for an error code, used when the backend sent no usable `message`. */
export function fallbackMessage(code: ApiErrorCode): string {
  return FALLBACK_MESSAGES[code as KnownErrorCode] ?? FALLBACK_MESSAGES.UNKNOWN_ERROR!;
}

/**
 * Build an {@link ApiError} from a non-2xx HTTP response payload.
 * Flow: read envelope fields → fall back to status-derived code → prefer header request id.
 */
export function errorFromResponse(status: number, payload: unknown, headerRequestId: string | null): ApiError {
  const body = payload && typeof payload === "object" ? (payload as Partial<ApiErrorBody>) : {};
  const code = (typeof body.error_code === "string" && body.error_code) || STATUS_TO_CODE[status] || (status >= 500 ? "INTERNAL_ERROR" : "UNKNOWN_ERROR");
  const message = (typeof body.message === "string" && body.message.trim()) || fallbackMessage(code);
  return new ApiError({ status, code, message, requestId: headerRequestId ?? body.request_id ?? null, details: body.details });
}

/**
 * Convert anything thrown by `fetch` (or our own code) into an {@link ApiError}.
 * - `AbortError` caused by our timeout → `TIMEOUT`
 * - `AbortError` caused by the caller → `ABORTED`
 * - `TypeError` (CORS, DNS, offline) → `NETWORK_ERROR`
 */
export function normalizeError(error: unknown, opts: { timedOut?: boolean } = {}): ApiError {
  if (isApiError(error)) return error;
  const name = error instanceof Error ? error.name : "";
  if (name === "AbortError" || name === "TimeoutError") {
    const code: KnownErrorCode = opts.timedOut || name === "TimeoutError" ? "TIMEOUT" : "ABORTED";
    return new ApiError({ status: 0, code, message: fallbackMessage(code) });
  }
  if (error instanceof TypeError) {
    return new ApiError({ status: 0, code: "NETWORK_ERROR", message: fallbackMessage("NETWORK_ERROR") });
  }
  return new ApiError({ status: 0, code: "UNKNOWN_ERROR", message: fallbackMessage("UNKNOWN_ERROR") });
}

/** `true` for user-initiated cancellations, which UI code should silently ignore. */
export function isAbortError(error: unknown): boolean {
  return isApiError(error) ? error.code === "ABORTED" : error instanceof Error && error.name === "AbortError";
}

/**
 * Human-readable message for toasts/forms. Appends the request id for 5xx errors so the
 * admin can quote it to the backend team (§6.2 "giữ request_id").
 */
export function getErrorMessage(error: unknown): string {
  const e = normalizeError(error);
  return e.status >= 500 && e.requestId ? `${e.message} (Mã tra cứu: ${e.requestId})` : e.message;
}

/** Slug conflict codes, used by forms to attach the error to the slug field. */
export const SLUG_CONFLICT_CODES = new Set<ApiErrorCode>(["CATEGORY_SLUG_EXISTS", "PRODUCT_SLUG_EXISTS", "NEWS_SLUG_EXISTS", "SLUG_INVALID"]);
