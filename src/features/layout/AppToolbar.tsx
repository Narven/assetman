import { open } from "@tauri-apps/plugin-dialog";
import { FolderPlus, LayoutGrid, List, Trash2, Upload } from "lucide-react";
import * as api from "../../api/tauri";
import type { StorageRecord } from "../../types/domain";

type Props = {
  storages: StorageRecord[];
  activeId: string | null;
  onChangeStorage: (id: string | null) => void;
  onAddStorage: () => void;
  onRefresh: () => void;
  currentFolderPath: string;
  activeStorageId: string | null;
  viewMode: "grid" | "list";
  onChangeViewMode: (mode: "grid" | "list") => void;
};

export function AppToolbar({
  storages,
  activeId,
  onChangeStorage,
  onAddStorage,
  onRefresh,
  currentFolderPath,
  activeStorageId,
  viewMode,
  onChangeViewMode,
}: Props) {
  const removeActive = async () => {
    if (!activeId) return;
    if (!confirm("Remove this storage from Assetman? (Does not delete remote data.)")) {
      return;
    }
    await api.deleteStorage(activeId);
    await onChangeStorage(null);
    onRefresh();
  };

  const importFiles = async () => {
    if (!activeStorageId) return;
    const picked = await open({ multiple: true, directory: false });
    if (picked === null) return;
    const paths = Array.isArray(picked) ? picked : [picked];
    await api.importFiles({
      storageId: activeStorageId,
      targetFolderPath: currentFolderPath,
      localPaths: paths,
    });
    onRefresh();
  };

  return (
    <header className="flex flex-wrap items-center gap-2 border-b border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950">
      <button
        type="button"
        className="inline-flex items-center gap-1 rounded-md bg-zinc-900 px-2.5 py-1.5 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
        onClick={onAddStorage}
      >
        <FolderPlus className="h-4 w-4" />
        New storage
      </button>
      <label className="flex items-center gap-2 text-sm">
        <span className="text-zinc-500">Active</span>
        <select
          className="max-w-[220px] rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          value={activeId ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            void onChangeStorage(v === "" ? null : v);
          }}
        >
          <option value="">—</option>
          {storages.map((s) => (
            <option key={s.id} value={s.id}>
              {s.displayName} ({s.kind})
            </option>
          ))}
        </select>
      </label>
      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2.5 py-1.5 text-sm dark:border-zinc-700"
          disabled={!activeStorageId}
          onClick={() => void importFiles()}
        >
          <Upload className="h-4 w-4" />
          Import
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded-md border border-red-300 px-2.5 py-1.5 text-sm text-red-700 disabled:opacity-40 dark:border-red-900 dark:text-red-300"
          disabled={!activeId}
          onClick={() => void removeActive()}
        >
          <Trash2 className="h-4 w-4" />
          Remove
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-md border border-zinc-300 px-2.5 py-1.5 text-sm dark:border-zinc-700"
          title={viewMode === "grid" ? "Switch to list view" : "Switch to grid view"}
          aria-label={viewMode === "grid" ? "Switch to list view" : "Switch to grid view"}
          onClick={() => onChangeViewMode(viewMode === "grid" ? "list" : "grid")}
        >
          {viewMode === "grid" ? (
            <List className="h-4 w-4" />
          ) : (
            <LayoutGrid className="h-4 w-4" />
          )}
        </button>
      </div>
    </header>
  );
}
