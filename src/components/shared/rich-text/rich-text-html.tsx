import { cn } from "@/lib/utils";

/**
 * Presentational part: renders HTML that has ALREADY been sanitized (server: sanitizeRichText,
 * browser previews: sanitizeRichTextClient) with the `.rich-text` typography. Renders nothing for "".
 * Usable in Server and Client Components; never pass unsanitized HTML.
 */
export function RichTextHtml({ safeHtml, className }: { safeHtml: string; className?: string }) {
  if (!safeHtml) return null;
  return <div className={cn("rich-text", className)} dangerouslySetInnerHTML={{ __html: safeHtml }} />;
}
