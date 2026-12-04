/** Runs once at server start-up: reports configuration problems in the server log (Vercel → Logs). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ checkEnv }, { logger }] = await Promise.all([import("@/lib/env"), import("@/lib/logger")]);
  const log = logger("Cấu hình");
  const { warnings, errors } = checkEnv();
  for (const e of errors) log.error(e);
  for (const w of warnings) log.warn(w);
  if (!errors.length && !warnings.length) log.info("Cấu hình máy chủ hợp lệ");
}
