"use client";

import { useEffect, useState } from "react";
import { apiErrorMessage, httpStatus, merchantApi } from "../merchantApi";
import type { BuilderPageRecord, PageVersion } from "../types";
import { Dialog } from "./Dialog";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/**
 * Published versions of the page. Restoring copies a version into the draft;
 * it goes live only when the merchant publishes again.
 */
export function HistoryDialog({
  open,
  onClose,
  storefrontId,
  path,
  hasUnsavedChanges,
  onRestored,
}: {
  open: boolean;
  onClose: () => void;
  storefrontId: number;
  path: string;
  hasUnsavedChanges: boolean;
  onRestored: (page: BuilderPageRecord, version: number) => void;
}) {
  const [versions, setVersions] = useState<PageVersion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restoring, setRestoring] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setVersions(null);
    setError(null);
    merchantApi
      .listVersions(storefrontId, path)
      .then(list => active && setVersions(list))
      .catch(e => {
        if (!active) return;
        // A page that was never saved has no history yet.
        setVersions([]);
        if (httpStatus(e) !== 404) setError(apiErrorMessage(e, "Could not load history"));
      });
    return () => {
      active = false;
    };
  }, [open, storefrontId, path]);

  const restore = async (version: number) => {
    const warning = hasUnsavedChanges
      ? `Restore version ${version}? Your unsaved changes will be lost.`
      : `Restore version ${version} into your draft? The live page won't change until you publish.`;
    if (!window.confirm(warning)) return;
    setRestoring(version);
    setError(null);
    try {
      const page = await merchantApi.restoreVersion(storefrontId, path, version);
      onRestored(page, version);
    } catch (e) {
      setError(apiErrorMessage(e, "Restore failed"));
    } finally {
      setRestoring(null);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Version history"
      description="Every publish is saved here. Restoring a version puts it in your draft so you can check it before publishing."
    >
      {error ? (
        <p role="alert" className="mb-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {versions === null ? (
        <p className="py-6 text-center text-sm text-gray-500">Loading…</p>
      ) : versions.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-500">No published versions yet. Publish this page to start its history.</p>
      ) : (
        <ol className="divide-y rounded-lg border">
          {versions.map(v => (
            <li key={v.version} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm font-medium">
                  Version {v.version}
                  {v.isLive ? (
                    <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">Live</span>
                  ) : null}
                </div>
                <div className="truncate text-xs text-gray-500">
                  {v.publishedAt ? dateFormat.format(new Date(v.publishedAt)) : "Unknown date"}
                  {v.title ? ` · ${v.title}` : ""}
                </div>
              </div>
              <button
                type="button"
                disabled={restoring !== null}
                onClick={() => restore(v.version)}
                className="rounded border px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-50"
              >
                {restoring === v.version ? "Restoring…" : "Restore"}
              </button>
            </li>
          ))}
        </ol>
      )}
    </Dialog>
  );
}
