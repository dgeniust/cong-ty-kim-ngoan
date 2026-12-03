/**
 * Auth form schemas (FRONTEND_API_INTEGRATION.md §4 login / change-password).
 */
import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Vui lòng nhập tên đăng nhập").max(150, "Tên đăng nhập quá dài"),
  // Passwords are never trimmed: whitespace may be part of the secret.
  password: z.string().min(1, "Vui lòng nhập mật khẩu").max(256, "Mật khẩu quá dài"),
});

export type LoginInput = z.infer<typeof loginSchema>;

/** Backend policy: 12–256 chars incl. lowercase, uppercase, digit and a non-alphanumeric, non-space char. */
export const PASSWORD_POLICY = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9\s])[\s\S]{12,256}$/;

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại"),
    new_password: z
      .string()
      .regex(PASSWORD_POLICY, "Mật khẩu mới 12–256 ký tự, gồm chữ thường, chữ hoa, số và ký tự đặc biệt"),
    confirm_password: z.string(),
  })
  .refine((v) => v.new_password === v.confirm_password, { path: ["confirm_password"], message: "Mật khẩu nhập lại không khớp" })
  .refine((v) => v.new_password !== v.current_password, { path: ["new_password"], message: "Mật khẩu mới phải khác mật khẩu hiện tại" });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/** Only allow same-site relative admin paths as post-login redirect targets (open-redirect guard). */
export function safeAdminRedirect(next: unknown): string {
  if (typeof next !== "string") return "/admin";
  if (!next.startsWith("/admin") || next.startsWith("//") || next.includes("\\") || next.startsWith("/admin/login")) return "/admin";
  return next;
}
