import { invoke } from "@tauri-apps/api/core";
import type {
  AssetNode,
  CommandErrorShape,
  CreateLocalStoragePayload,
  CreateMegaStoragePayload,
  ImportFilesPayload,
  ListFolderPayload,
  MaterializePayload,
  MaterializeResult,
  StorageRecord,
} from "../types/domain";

export class ApiError extends Error {
  readonly code: string;

  constructor(shape: CommandErrorShape) {
    super(shape.message);
    this.name = "ApiError";
    this.code = shape.code;
  }
}

function parseInvokeError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  if (typeof e === "string") {
    try {
      const o = JSON.parse(e) as unknown;
      if (
        o &&
        typeof o === "object" &&
        "code" in o &&
        "message" in o &&
        typeof (o as CommandErrorShape).code === "string" &&
        typeof (o as CommandErrorShape).message === "string"
      ) {
        return new ApiError(o as CommandErrorShape);
      }
    } catch {
      /* fall through */
    }
    return new ApiError({ code: "unknown", message: e });
  }
  if (e && typeof e === "object" && "message" in e) {
    const msg = String((e as { message?: unknown }).message);
    return new ApiError({ code: "unknown", message: msg });
  }
  return new ApiError({
    code: "unknown",
    message: String(e),
  });
}

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(cmd, args ?? {});
  } catch (e) {
    throw parseInvokeError(e);
  }
}

export function listStorages(): Promise<StorageRecord[]> {
  return call<StorageRecord[]>("list_storages");
}

export function createMegaStorage(
  payload: CreateMegaStoragePayload,
): Promise<StorageRecord> {
  return call<StorageRecord>("create_mega_storage", { payload });
}

export function createLocalStorage(
  payload: CreateLocalStoragePayload,
): Promise<StorageRecord> {
  return call<StorageRecord>("create_local_storage", { payload });
}

export function deleteStorage(storageId: string): Promise<void> {
  return call<void>("delete_storage", { storage_id: storageId });
}

export function setActiveStorage(storageId: string | null): Promise<void> {
  return call<void>("set_active_storage", {
    storage_id: storageId === null ? null : storageId,
  });
}

export function getActiveStorageId(): Promise<string | null> {
  return call<string | null>("get_active_storage_id");
}

export function listFolder(payload: ListFolderPayload): Promise<AssetNode[]> {
  return call<AssetNode[]>("list_folder", { payload });
}

export function materializeForDrag(
  payload: MaterializePayload,
): Promise<MaterializeResult> {
  return call<MaterializeResult>("materialize_for_drag", { payload });
}

export function importFiles(payload: ImportFilesPayload): Promise<void> {
  return call<void>("import_files", { payload });
}
