import type { JsonValue } from "./json";

export type StorageKind = "mega" | "local";

export interface StorageRecord {
  id: string;
  kind: StorageKind | string;
  displayName: string;
  config: JsonValue;
  createdAt: number;
}

export type AssetKind = "folder" | "file";

export interface AssetNode {
  kind: AssetKind;
  name: string;
  path: string;
  size?: number | null;
  modifiedMs?: number | null;
}

export interface CommandErrorShape {
  code: string;
  message: string;
}

export interface CreateMegaStoragePayload {
  displayName: string;
  rootPath: string;
  megaCmdPrefix?: string | null;
}

export interface CreateLocalStoragePayload {
  displayName: string;
  rootPath: string;
}

export interface ListFolderPayload {
  storageId: string;
  folderPath: string;
}

export interface MaterializePayload {
  storageId: string;
  filePath: string;
}

export interface MaterializeResult {
  localPath: string;
  previewDataUrl?: string | null;
}

export interface ImportFilesPayload {
  storageId: string;
  targetFolderPath: string;
  localPaths: string[];
}
