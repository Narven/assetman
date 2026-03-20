import { useState } from "react";
import * as api from "../../api/tauri";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
};

export function AddStorageModal({ open, onClose, onCreated }: Props) {
  const [tab, setTab] = useState<"mega" | "local">("mega");
  const [displayName, setDisplayName] = useState("");
  const [rootPath, setRootPath] = useState("");
  const [megaPrefix, setMegaPrefix] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      if (tab === "mega") {
        await api.createMegaStorage({
          displayName,
          rootPath,
          megaCmdPrefix: megaPrefix.trim() ? megaPrefix.trim() : null,
        });
      } else {
        await api.createLocalStorage({ displayName, rootPath });
      }
      setDisplayName("");
      setRootPath("");
      setMegaPrefix("");
      onCreated();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-lg border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Connect storage</h2>
          <button
            type="button"
            className="rounded px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <div className="mb-3 flex gap-2">
          <button
            type="button"
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === "mega"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-zinc-100 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            }`}
            onClick={() => setTab("mega")}
          >
            Mega.nz
          </button>
          <button
            type="button"
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === "local"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-zinc-100 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            }`}
            onClick={() => setTab("local")}
          >
            Local folder
          </button>
        </div>
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-200">
              Display name
            </span>
            <input
              className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="My assets"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-200">
              {tab === "mega" ? "Remote root path" : "Absolute folder path"}
            </span>
            <input
              className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-900"
              value={rootPath}
              onChange={(e) => setRootPath(e.target.value)}
              placeholder={tab === "mega" ? "/Assets/Game" : "/Users/me/Assets"}
            />
          </label>
          {tab === "mega" ? (
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-200">
                Mega command prefix (optional)
              </span>
              <input
                className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-900"
                value={megaPrefix}
                onChange={(e) => setMegaPrefix(e.target.value)}
                placeholder="mega-"
              />
              <p className="mt-1 text-xs text-zinc-500">
                Leave empty for default <code className="font-mono">mega-</code> (MEGAcmd on PATH).
              </p>
            </label>
          ) : null}
          {tab === "mega" ? (
            <p className="text-xs text-zinc-500">
              Requires MEGAcmd running locally. Only paths under this remote root are shown.
            </p>
          ) : (
            <p className="text-xs text-zinc-500">
              Uses your machine filesystem; useful for testing without cloud.
            </p>
          )}
          {error ? (
            <p className="rounded-md bg-red-500/10 p-2 text-sm text-red-700 dark:text-red-300">
              {error}
            </p>
          ) : null}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || !displayName.trim() || !rootPath.trim()}
            className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
            onClick={() => void submit()}
          >
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
