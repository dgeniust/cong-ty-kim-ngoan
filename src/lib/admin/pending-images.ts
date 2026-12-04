/**
 * Images picked in the admin but not saved yet. They stay in the browser's memory only:
 * `addPendingImage(file)` returns a `blob:` URL usable as a preview (also inside the same-origin live
 * preview iframe); `pendingImage(url)` gives the File back when the admin presses Save
 * (lib/admin/backend-writes.ts uploads it to the backend). Nothing is uploaded to the website server.
 */
const files = new Map<string, File>();

export function addPendingImage(file: File): string {
  const url = URL.createObjectURL(file);
  files.set(url, file);
  return url;
}

export const pendingImage = (url: string): File | undefined => files.get(url);
