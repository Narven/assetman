import { useCallback, useEffect, useState } from "react";
import * as api from "./api/tauri";
import { AssetGrid } from "./features/browser/AssetGrid";
import { AssetList } from "./features/browser/AssetList";
import { FolderTree } from "./features/browser/FolderTree";
import { AddStorageModal } from "./features/layout/AddStorageModal";
import { AppToolbar } from "./features/layout/AppToolbar";
import { useStorages } from "./hooks/useStorages";
import type { AssetNode } from "./types/domain";

function App() {
  const {
    storages,
    activeId,
    loading: storagesLoading,
    error: storagesError,
    refresh,
    selectStorage,
  } = useStorages();

  const [folderPath, setFolderPath] = useState("");
  const [nodes, setNodes] = useState<AssetNode[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [stagedLocalPath, setStagedLocalPath] = useState<string | null>(null);
  const [stagedForAssetPath, setStagedForAssetPath] = useState<string | null>(
    null,
  );
  const [staging, setStaging] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const reloadFolder = useCallback(async () => {
    if (!activeId) {
      setNodes([]);
      return;
    }
    setListLoading(true);
    setListError(null);
    try {
      const n = await api.listFolder({
        storageId: activeId,
        folderPath,
      });
      setNodes(n);
    } catch (e) {
      setListError(e instanceof Error ? e.message : String(e));
      setNodes([]);
    } finally {
      setListLoading(false);
    }
  }, [activeId, folderPath]);

  useEffect(() => {
    void reloadFolder();
  }, [reloadFolder]);

  useEffect(() => {
    setSelectedFilePath(null);
    setStagedLocalPath(null);
    setStagedForAssetPath(null);
  }, [activeId, folderPath]);

  const onChangeStorage = async (id: string | null) => {
    await selectStorage(id);
    setFolderPath("");
  };

  const prepareDrag = async () => {
    if (!activeId || !selectedFilePath) return;
    setStaging(true);
    try {
      const r = await api.materializeForDrag({
        storageId: activeId,
        filePath: selectedFilePath,
      });
      setStagedForAssetPath(selectedFilePath);
      setStagedLocalPath(r.localPath);
    } catch (e) {
      alert(e instanceof Error ? e.message : String(e));
    } finally {
      setStaging(false);
    }
  };

  const onDragStartFile = (e: React.DragEvent, localPath: string) => {
    e.dataTransfer.setData("text/plain", localPath);
    const norm = localPath.replace(/\\/g, "/");
    const segs = norm.split("/").filter((s) => s.length > 0);
    const uri = `file:///${segs.map(encodeURIComponent).join("/")}`;
    e.dataTransfer.setData("text/uri-list", uri);
    e.dataTransfer.effectAllowed = "copy";
  };

  return (
    <div className="flex h-screen min-h-0 flex-col">
      <AppToolbar
        storages={storages}
        activeId={activeId}
        onChangeStorage={(id) => void onChangeStorage(id)}
        onAddStorage={() => setAddOpen(true)}
        onRefresh={() => {
          void refresh();
          void reloadFolder();
        }}
        currentFolderPath={folderPath}
        activeStorageId={activeId}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
      />
      {storagesLoading ? (
        <div className="p-3 text-sm text-zinc-500">Loading storages…</div>
      ) : null}
      {storagesError ? (
        <div className="p-3 text-sm text-red-600">{storagesError}</div>
      ) : null}
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-72 min-w-0 flex-col border-r border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950/50">
          <FolderTree
            storageId={activeId}
            selectedPath={folderPath}
            onSelectFolder={(p) => setFolderPath(p)}
          />
        </aside>
        <main className="flex min-w-0 min-h-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-950/40">
            <span className="text-zinc-500">Folder</span>
            <span className="font-mono text-xs text-zinc-800 dark:text-zinc-100">
              {folderPath === "" ? "/" : folderPath}
            </span>
            {listLoading ? (
              <span className="text-xs text-zinc-400">loading…</span>
            ) : null}
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                className="rounded-md border border-zinc-300 px-2 py-1 text-xs font-medium disabled:opacity-40 dark:border-zinc-700"
                disabled={!selectedFilePath || !activeId}
                onClick={() => void prepareDrag()}
              >
                {staging ? "Preparing…" : "Prepare drag (Unreal)"}
              </button>
            </div>
          </div>
          {listError ? (
            <div className="p-3 text-sm text-red-600">{listError}</div>
          ) : null}
          {viewMode === "list" ? (
            <AssetList
              storageId={activeId}
              nodes={nodes}
              selectedFilePath={selectedFilePath}
              stagedLocalPath={stagedLocalPath}
              stagedForAssetPath={stagedForAssetPath}
              staging={staging}
              onSelectFile={setSelectedFilePath}
              onOpenFolder={(p) => setFolderPath(p)}
              onDragStartFile={onDragStartFile}
            />
          ) : (
            <AssetGrid
              storageId={activeId}
              nodes={nodes}
              selectedFilePath={selectedFilePath}
              stagedLocalPath={stagedLocalPath}
              stagedForAssetPath={stagedForAssetPath}
              staging={staging}
              onSelectFile={setSelectedFilePath}
              onOpenFolder={(p) => setFolderPath(p)}
              onDragStartFile={onDragStartFile}
            />
          )}
        </main>
      </div>
      <AddStorageModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={() => void refresh()}
      />
    </div>
  );
}

export default App;
