import { timingSafeEqual } from "node:crypto";
import { CRON_SECRET } from "@/lib/env";
import { allImageSources } from "@/lib/media/signed.server";
import { warmMedia } from "@/lib/media/warm.server";

/**
 * GET /api/media/warm — resize every backend photo in advance (lib/media/warm.server.ts).
 *
 * Called once a day by Vercel Cron (vercel.json) and usable right after a deploy:
 *   curl -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/media/warm
 * Photos already cached cost one cheap probe each. Disabled (404) while `CRON_SECRET` is not set.
 */
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = CRON_SECRET;
  if (!secret || secret.length < 16) return new Response(null, { status: 404 });
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return new Response(null, { status: 401 });

  const keys = (await allImageSources()).map((e) => e.src);
  const result = await warmMedia(keys);
  return Response.json({ photos: keys.length, ...result }, { headers: { "Cache-Control": "no-store" } });
}
