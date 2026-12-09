/**
 * Sample ("mock") content switch – TEMPORARILY OFF (09/12/2026).
 *
 * The code ships demo content (texts, stock photos/videos, sample articles, sample menu links, stats such as
 * "10+ năm"…) as the DEFAULT of each website content group (lib/common/registry.ts). With this switch off:
 *  - the website shows ONLY what is saved in the backend (`/api/v1/common`); a group or field that is not saved
 *    is EMPTY and the page shows "Chưa có nội dung" (or hides the block) instead of demo content;
 *  - the admin's "Khôi phục mặc định" empties the group, and the admin no longer writes demo content to the backend.
 * Configuration groups (company identity & sector names, steel calculator factors, product-page UI copy) are not
 * sample content and keep their defaults. Full list: docs/CHECKLIST-MOCK-HARDCODE.md.
 *
 * To bring the demo content back: set SHOW_SAMPLE_CONTENT = true.
 */
export const SHOW_SAMPLE_CONTENT = false;
