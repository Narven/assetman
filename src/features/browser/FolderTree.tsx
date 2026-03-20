import { ChevronDown, ChevronRight, Folder } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import * as api from "../../api/tauri";
import type { AssetNode } from "../../types/domain";

type Props = {
  storageId: string | null;
  selectedPath: string;
  onSelectFolder: (path: string) => void;
};

export function FolderTree({ storageId, selectedPath, onSelectFolder }: Props) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set([""]));
  const [childrenByPath, setChildrenByPath] = useState<Map<string, AssetNode[]>>(
    () => new Map(),
  );
  const [loadingPaths, setLoadingPaths] = useState<Set<string>>(
    () => new Set(),
  );
  const cacheRef = useRef(new Map<string, AssetNode[]>());

  const loadChildren = useCallback(async (folderPath: string) => {
    if (!storageId) return;
    if (cacheRef.current.has(folderPath)) {
      setChildrenByPath(new Map(cacheRef.current));
      return;
    }
    setLoadingPaths((s) => new Set(s).add(folderPath));
    try {
      const nodes = await api.listFolder({
        storageId,
        folderPath,
      });
      const folders = nodes.filter((n) => n.kind === "folder");
      cacheRef.current.set(folderPath, folders);
      setChildrenByPath(new Map(cacheRef.current));
    } finally {
      setLoadingPaths((s) => {
        const n = new Set(s);
        n.delete(folderPath);
        return n;
      });
    }
  }, [storageId]);

  useEffect(() => {
    if (!storageId) {
      cacheRef.current = new Map();
      setChildrenByPath(new Map());
      setExpanded(new Set([""]));
      return;
    }
    cacheRef.current = new Map();
    setChildrenByPath(new Map());
    setExpanded(new Set([""]));
    void loadChildren("");
  }, [storageId, loadChildren]);

  const toggle = (path: string) => {
    setExpanded((prev) => {
      const n = new Set(prev);
      if (n.has(path)) n.delete(path);
      else n.add(path);
      return n;
    });
    void loadChildren(path);
  };

  const renderNode = (path: string, depth: number) => {
    const kids = childrenByPath.get(path) ?? [];
    const isOpen = expanded.has(path);
    const isLoading = loadingPaths.has(path);
    const isSelected = selectedPath === path;

    return (
      <div key={path || "root"} className="select-none">
        <button
          type="button"
          className={`flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-sm hover:bg-zinc-200/80 dark:hover:bg-zinc-800/80 ${
            isSelected ? "bg-zinc-200 dark:bg-zinc-800" : ""
          }`}
          style={{ paddingLeft: 4 + depth * 12 }}
          onClick={() => onSelectFolder(path)}
        >
          <span
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center"
            onClick={(e) => {
              e.stopPropagation();
              toggle(path);
            }}
            role="presentation"
          >
            {isOpen ? (
              <ChevronDown className="h-4 w-4 text-zinc-500" />
            ) : (
              <ChevronRight className="h-4 w-4 text-zinc-500" />
            )}
          </span>
          <Folder className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="truncate">{path === "" ? "Root" : path}</span>
          {isLoading ? (
            <span className="ml-auto text-[10px] text-zinc-400">…</span>
          ) : null}
        </button>
        {isOpen ? (
          <div>
            {kids.map((f) => (
              <div key={f.path}>{renderNode(f.path, depth + 1)}</div>
            ))}
          </div>
        ) : null}
      </div>
    );
  };

  if (!storageId) {
    return (
      <div className="p-3 text-sm text-zinc-500">Select a storage to browse.</div>
    );
  }

  return <div className="p-2">{renderNode("", 0)}</div>;
}
