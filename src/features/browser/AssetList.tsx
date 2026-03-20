import { useVirtualizer } from "@tanstack/react-virtual";
import { Folder, Loader2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as api from "../../api/tauri";
import type { AssetNode } from "../../types/domain";
import {
  badgeClassesForCategory,
  categorizeExtension,
  extensionOf,
  iconForFileName,
} from "../../lib/fileIcons";

type Props = {
  nodes: AssetNode[];
  storageId: string | null;
  selectedFilePath: string | null;
  stagedLocalPath: string | null;
  stagedForAssetPath: string | null;
  staging: boolean;
  onSelectFile: (path: string | null) => void;
  onOpenFolder: (path: string) => void;
  onDragStartFile: (e: React.DragEvent, localPath: string) => void;
};

const ROW_H = 44;

export function AssetList({
  nodes,
  storageId,
  selectedFilePath,
  stagedLocalPath,
  stagedForAssetPath,
  staging,
  onSelectFile,
  onOpenFolder,
  onDragStartFile,
}: Props) {
  const parentRef = useRef<HTMLDivElement>(null);
  const thumbCacheRef = useRef<Map<string, string>>(new Map());
  const loadingThumbsRef = useRef<Set<string>>(new Set());
  const [thumbsByPath, setThumbsByPath] = useState<Record<string, string>>(
    {},
  );

  const rows = useMemo(() => {
    const folders = nodes.filter((n) => n.kind === "folder");
    const files = nodes.filter((n) => n.kind === "file");
    return [...folders, ...files];
  }, [nodes]);

  const ensureThumb = useCallback(
    async (assetPath: string) => {
      if (!storageId) return;
      if (thumbCacheRef.current.has(assetPath)) return;
      if (loadingThumbsRef.current.has(assetPath)) return;
      loadingThumbsRef.current.add(assetPath);
      try {
        const r = await api.materializeForDrag({
          storageId,
          filePath: assetPath,
        });
        const preview = r.previewDataUrl ?? null;
        const value = preview ?? "";
        thumbCacheRef.current.set(assetPath, value);
        setThumbsByPath((prev) => ({ ...prev, [assetPath]: value }));
      } finally {
        loadingThumbsRef.current.delete(assetPath);
      }
    },
    [storageId],
  );

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_H,
    overscan: 14,
  });

  useEffect(() => {
    virtualizer.measure();
  }, [rows.length, virtualizer]);

  const virtualItems = virtualizer.getVirtualItems();

  const visibleImagePaths = useMemo(() => {
    const out = new Set<string>();
    for (const vi of virtualItems) {
      const node = rows[vi.index];
      if (!node) continue;
      if (node.kind !== "file") continue;
      const ext = extensionOf(node.name);
      if (categorizeExtension(ext) !== "image") continue;
      out.add(node.path);
    }
    return Array.from(out).sort();
  }, [virtualItems, rows]);

  const visibleImageKey = visibleImagePaths.join("|");

  useEffect(() => {
    if (!storageId) return;
    for (const p of visibleImagePaths) {
      void ensureThumb(p);
    }
  }, [storageId, visibleImageKey, ensureThumb]);

  if (rows.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-sm text-zinc-500">
        This folder is empty.
      </div>
    );
  }

  return (
    <div
      ref={parentRef}
      className="h-full min-h-0 flex-1 overflow-auto border-l border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div
        className="relative w-full"
        style={{ height: `${virtualizer.getTotalSize()}px` }}
      >
        {virtualItems.map((vi) => {
          const node = rows[vi.index];
          const ext = extensionOf(node.name);
          const cat = categorizeExtension(ext);
          const Icon =
            node.kind === "folder" ? Folder : iconForFileName(node.name);
          const selected = selectedFilePath === node.path && node.kind === "file";
          const staged =
            node.kind === "file" &&
            stagedForAssetPath === node.path &&
            !!stagedLocalPath;
          const draggable = staged && !!stagedLocalPath;
          const isImage = node.kind === "file" && cat === "image";
          const thumbPreviewDataUrl = isImage ? thumbsByPath[node.path] : undefined;
          const showThumb = isImage && !!thumbPreviewDataUrl;

          return (
            <div
              key={node.path}
              className={`absolute left-0 top-0 flex w-full items-center gap-3 border-b border-zinc-100 px-3 text-sm dark:border-zinc-900 ${
                selected
                  ? "bg-sky-500/10"
                  : "hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
              }`}
              style={{
                height: ROW_H,
                transform: `translateY(${vi.start}px)`,
              }}
              draggable={draggable}
              onDragStart={(e) => {
                if (stagedLocalPath && staged) {
                  onDragStartFile(e, stagedLocalPath);
                }
              }}
              onClick={() => {
                if (node.kind === "folder") {
                  onOpenFolder(node.path);
                  onSelectFile(null);
                } else {
                  onSelectFile(node.path);
                }
              }}
              onDoubleClick={() => {
                if (node.kind === "folder") {
                  onOpenFolder(node.path);
                }
              }}
            >
              <div className="relative flex h-6 w-6 shrink-0 items-center justify-center">
                {showThumb ? (
                  <img
                    className="h-6 w-6 rounded object-cover"
                    src={thumbPreviewDataUrl!}
                    alt={node.name}
                    draggable={false}
                  />
                ) : (
                  <Icon
                    className={`h-5 w-5 shrink-0 ${
                      node.kind === "folder"
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-zinc-600 dark:text-zinc-300"
                    }`}
                  />
                )}
              </div>
              <div className="min-w-0 flex-1 truncate font-medium">
                {node.name}
              </div>
              {node.kind === "file" ? (
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${badgeClassesForCategory(cat)}`}
                >
                  {ext ? `.${ext}` : "file"}
                </span>
              ) : (
                <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-zinc-400">
                  folder
                </span>
              )}
              {node.kind === "file" && staging && selected ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-zinc-400" />
              ) : null}
              {node.kind === "file" && staged ? (
                <span className="shrink-0 text-[10px] text-emerald-600 dark:text-emerald-400">
                  ready
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

