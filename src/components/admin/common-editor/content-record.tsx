"use client";

/**
 * Glue between a server-read website-content record (lib/common/server.ts getWebContentRecord) and a dedicated editor
 * (Thông tin chung, Nội dung Phân bón, Nội dung Lốp xe / Sắt thép): the state notice above the form and the version
 * history below it. After a restore the page is refreshed; the page keys the form by version, so the form restarts
 * from the restored content.
 */
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { WebContentKey } from "@/lib/common/registry";
import type { AdminContentState } from "@/lib/common/state";
import { ContentHistory } from "./content-history";
import { ContentStateNotice, ContentVersionLine } from "./content-state";

/** Optional slots of the dedicated editors. */
export type RecordSlots = { notice?: ReactNode; history?: ReactNode };

/** Version line + state banner, shown above the form. */
export function RecordNotice({ state, version, updatedAt, updatedBy }: { state: AdminContentState; version: number | null; updatedAt: string | null; updatedBy: number | null }) {
  return (
    <div className="mb-4 space-y-2">
      <p className="text-xs text-hub-ink/50">
        <ContentVersionLine version={version} updatedAt={updatedAt} updatedBy={updatedBy} />
      </p>
      <ContentStateNotice state={state} />
    </div>
  );
}

/** Version history of the key, shown below the form; a restore reloads the page data. */
export function RecordHistory({ k, version }: { k: WebContentKey; version: number | null }) {
  const router = useRouter();
  return <ContentHistory k={k} currentVersion={version} onRestored={() => router.refresh()} className="mt-6" />;
}
