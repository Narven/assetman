import { useCallback, useEffect, useState } from "react";
import * as api from "../api/tauri";
import type { StorageRecord } from "../types/domain";

export function useStorages() {
  const [storages, setStorages] = useState<StorageRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, active] = await Promise.all([
        api.listStorages(),
        api.getActiveStorageId(),
      ]);
      setStorages(list);
      setActiveId(active);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const selectStorage = useCallback(async (id: string | null) => {
    await api.setActiveStorage(id);
    setActiveId(id);
  }, []);

  return {
    storages,
    activeId,
    loading,
    error,
    refresh,
    selectStorage,
  };
}
