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

const TILE_W = 220;
const TILE_H = 190;
const TILE_GAP_PX = 12; // tailwind gap-3

export function AssetGrid({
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
  const [thumbsByPath, setThumbsByPath] = useState<Record<string, string>>({});
  const [columnCount, setColumnCount] = useState(1);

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

  useEffect(() => {
    const el = parentRef.current;
    if (!el) return;

    const compute = () => {
      const w = el.clientWidth;
      const cols = Math.max(
        1,
        Math.floor((w + TILE_GAP_PX) / (TILE_W + TILE_GAP_PX)),
      );
      setColumnCount(cols);
    };

    compute();
    const ro = new ResizeObserver(() => compute());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cols = Math.max(1, columnCount);
  const rowCount = Math.ceil(rows.length / cols);

  const rowVirtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => parentRef.current,
    estimateSize: () => TILE_H,
    overscan: 6,
  });

  useEffect(() => {
    rowVirtualizer.measure();
  }, [rowCount, cols, rowVirtualizer]);

  const virtualRows = rowVirtualizer.getVirtualItems();

  const visibleImagePaths = useMemo(() => {
    if (!virtualRows.length) return [];
    const set = new Set<string>();
    for (const vr of virtualRows) {
      const rowStart = vr.index * cols;
      const rowEnd = Math.min(rowStart + cols, rows.length);
      for (let i = rowStart; i < rowEnd; i++) {
        const node = rows[i];
        if (node.kind !== "file") continue;
        const ext = extensionOf(node.name);
        if (categorizeExtension(ext) !== "image") continue;
        set.add(node.path);
      }
    }
    return Array.from(set).sort();
  }, [virtualRows, cols, rows]);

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
        style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
      >
        {virtualRows.map((vr) => {
          const rowStart = vr.index * cols;
          const rowEnd = Math.min(rowStart + cols, rows.length);

          return (
            <div
              key={vr.index}
              className="absolute left-0 top-0 flex w-full gap-3 px-3"
              style={{
                height: TILE_H,
                transform: `translateY(${vr.start}px)`,
              }}
            >
              {rows.slice(rowStart, rowEnd).map((node) => {
                const ext = extensionOf(node.name);
                const cat = categorizeExtension(ext);
                const Icon =
                  node.kind === "folder" ? Folder : iconForFileName(node.name);

                const selected =
                  selectedFilePath === node.path && node.kind === "file";
                const staged =
                  node.kind === "file" &&
                  stagedForAssetPath === node.path &&
                  !!stagedLocalPath;
                const draggable = staged && !!stagedLocalPath;

                const isImage = node.kind === "file" && cat === "image";
                const thumbPreviewDataUrl = isImage
                  ? thumbsByPath[node.path]
                  : undefined;
                const showThumb = isImage && !!thumbPreviewDataUrl;

                return (
                  <div
                    key={node.path}
                    style={{ width: TILE_W, height: TILE_H - 18 }}
                    className={`flex shrink-0 flex-col rounded-lg border bg-white p-2 text-sm shadow-sm transition-colors dark:bg-zinc-950 dark:shadow-none ${
                      selected
                        ? "border-sky-400/60 bg-sky-500/10"
                        : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900/40"
                    }`}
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
                    <div className="relative flex h-24 w-full items-center justify-center overflow-hidden rounded bg-zinc-100 dark:bg-zinc-900">
                      {showThumb ? (
                        <img
                          className="h-full w-full object-cover"
                          src={thumbPreviewDataUrl!}
                          alt={node.name}
                          draggable={false}
                        />
                      ) : (
                        <Icon
                          className={`h-10 w-10 ${
                            node.kind === "folder"
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-zinc-600 dark:text-zinc-300"
                          }`}
                        />
                      )}
                      {node.kind === "file" && staging && selected ? (
                        <div className="absolute right-1 top-1 rounded bg-white/80 p-1 dark:bg-zinc-950/80">
                          <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-2 min-w-0 flex-1">
                      <div className="truncate font-medium leading-tight">
                        {node.name}
                      </div>
                    </div>

                    {node.kind === "file" ? (
                      <div className="mt-2">
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${badgeClassesForCategory(cat)}`}
                        >
                          {ext ? `.${ext}` : "file"}
                        </span>
                      </div>
                    ) : (
                      <div className="mt-2 text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                        folder
                      </div>
                    )}

                    {node.kind === "file" && staged ? (
                      <div className="mt-2 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        ready
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
