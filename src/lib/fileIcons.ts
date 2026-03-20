import type { LucideIcon } from "lucide-react";
import {
  Box,
  File,
  FileAudio,
  FileCode,
  FileImage,
  FileVideo,
  Music,
} from "lucide-react";

export type FileCategory =
  | "image"
  | "video"
  | "audio"
  | "model"
  | "code"
  | "other";

const IMAGE = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "tga",
  "bmp",
  "tif",
  "tiff",
  "exr",
  "hdr",
  "svg",
  "ico",
]);

const VIDEO = new Set([
  "mp4",
  "mov",
  "webm",
  "mkv",
  "avi",
  "m4v",
  "wmv",
]);

const AUDIO = new Set([
  "wav",
  "mp3",
  "ogg",
  "flac",
  "aiff",
  "aif",
  "m4a",
  "wma",
]);

const MODEL = new Set([
  "fbx",
  "obj",
  "gltf",
  "glb",
  "blend",
  "dae",
  "stl",
  "usd",
  "usda",
  "usdc",
  "usdz",
]);

const CODE = new Set([
  "ts",
  "tsx",
  "js",
  "jsx",
  "json",
  "rs",
  "cpp",
  "c",
  "h",
  "hpp",
  "cs",
  "py",
  "lua",
  "shader",
  "hlsl",
  "usf",
  "ush",
  "uproject",
  "uplugin",
]);

export function extensionOf(name: string): string {
  const i = name.lastIndexOf(".");
  if (i <= 0 || i === name.length - 1) return "";
  return name.slice(i + 1).toLowerCase();
}

export function categorizeExtension(ext: string): FileCategory {
  if (!ext) return "other";
  if (IMAGE.has(ext)) return "image";
  if (VIDEO.has(ext)) return "video";
  if (AUDIO.has(ext)) return "audio";
  if (MODEL.has(ext)) return "model";
  if (CODE.has(ext)) return "code";
  return "other";
}

export function iconForCategory(category: FileCategory): LucideIcon {
  switch (category) {
    case "image":
      return FileImage;
    case "video":
      return FileVideo;
    case "audio":
      return FileAudio;
    case "model":
      return Box;
    case "code":
      return FileCode;
    default:
      return File;
  }
}

export function iconForFileName(name: string): LucideIcon {
  const ext = extensionOf(name);
  const cat = categorizeExtension(ext);
  if (cat === "audio" && (ext === "wav" || ext === "mp3")) {
    return Music;
  }
  return iconForCategory(cat);
}

export function badgeClassesForCategory(category: FileCategory): string {
  switch (category) {
    case "image":
      return "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200";
    case "video":
      return "bg-violet-500/15 text-violet-800 dark:text-violet-200";
    case "audio":
      return "bg-sky-500/15 text-sky-800 dark:text-sky-200";
    case "model":
      return "bg-amber-500/15 text-amber-900 dark:text-amber-100";
    case "code":
      return "bg-orange-500/15 text-orange-900 dark:text-orange-100";
    default:
      return "bg-zinc-500/15 text-zinc-700 dark:text-zinc-200";
  }
}
