import { useCallback, useEffect, useState } from 'react';
import { DatabaseBackup, Eye, FolderOpen, RefreshCw, RotateCcw, Save } from 'lucide-react';
import { api, errMessage } from '../lib/api';
import { formatDate } from '../shared/format';
import type { BackupFile, Settings } from '../shared/types';
import { PageHeader, Button, Field, Input, EmptyState, Spinner } from '../components/ui';
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/Confirm';

function humanSize(bytes: number): string {
  if (!isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** ISO timestamp -> local date (per settings format) + HH:MM */
function localDateTime(iso: string, format = 'DD/MM/YYYY'): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, '0');
  const dateStr = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  return `${formatDate(dateStr, format)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

interface BackupForm {
  auto_backup_daily: boolean;
  backup_on_exit: boolean;
  backup_dir: string;
  backup_keep: string;
}

function settingsToForm(s: Settings): BackupForm {
  return {
    auto_backup_daily: s.auto_backup_daily === 1,
    backup_on_exit: s.backup_on_exit === 1,
    backup_dir: s.backup_dir || '',
    backup_keep: String(s.backup_keep ?? 0),
  };
}

export default function BackupRestore() {
  const toast = useToast();
  const confirm = useConfirm();

  const [settings, setSettings] = useState<Settings | null>(null);
  const [form, setForm] = useState<BackupForm | null>(null);
  const [backups, setBackups] = useState<BackupFile[]>([]);
  const [defaultPath, setDefaultPath] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null); // busy key for buttons
  const [saving, setSaving] = useState(false);

  const refreshList = useCallback(async () => {
    try {
      const list = await api.backup.list();
      setBackups(list);
    } catch (e) {
      toast.error(errMessage(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [s, list, p] = await Promise.all([
          api.settings.getAll(),
          api.backup.list(),
          api.app.backupsPath().catch(() => ''),
        ]);
        setSettings(s);
        setForm(settingsToForm(s));
        setBackups(list);
        setDefaultPath(p);
      } catch (e) {
        toast.error(errMessage(e));
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const effectiveFolder = (settings?.backup_dir || '').trim() || defaultPath;

  async function backupNow(destDir?: string) {
    setBusy(destDir ? 'folder' : 'now');
    try {
      const res = await api.backup.now(destDir);
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
      await refreshList();
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function backupToFolder() {
    try {
      const folder = await api.dialogs.pickFolder('Choose backup folder');
      if (!folder) return; // user cancelled
      await backupNow(folder);
    } catch (e) {
      toast.error(errMessage(e));
      setBusy(null);
    }
  }

  async function revealFolder() {
    try {
      await api.backup.revealFolder();
    } catch (e) {
      toast.error(errMessage(e));
    }
  }

  async function revealFile(path: string) {
    try {
      await api.backup.revealFile(path);
    } catch (e) {
      toast.error(errMessage(e));
    }
  }

  async function restore(b: BackupFile) {
    setBusy(b.path);
    try {
      const v = await api.backup.validate(b.path);
      if (!v.ok) {
        toast.error(v.message);
        return;
      }
      const ok = await confirm({
        danger: true,
        title: 'Restore backup',
        message: `Restoring will REPLACE the current database with ${b.name}. A safety backup of your current data will be created automatically. Continue?`,
        confirmLabel: 'Restore',
      });
      if (!ok) return;
      const res = await api.backup.restore(b.path);
      if (res.ok) {
        toast.success(res.message);
        await refreshList();
        // Give the user a moment to read the toast before the app reloads.
        setTimeout(() => window.location.reload(), 1500);
      } else {
        toast.error(res.message);
      }
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function saveSettings() {
    if (!form) return;
    const keep = Number(form.backup_keep.trim());
    if (!isFinite(keep) || keep < 0 || !Number.isInteger(keep)) {
      toast.error('Backup keep must be a whole number of 0 or more (0 = keep all)');
      return;
    }
    setSaving(true);
    try {
      const updated = await api.settings.update({
        auto_backup_daily: form.auto_backup_daily ? 1 : 0,
        backup_on_exit: form.backup_on_exit ? 1 : 0,
        backup_dir: form.backup_dir.trim(),
        backup_keep: keep,
      });
      setSettings(updated);
      setForm(settingsToForm(updated));
      toast.success('Backup settings saved');
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader title="Backup & Restore" />
        <Spinner label="Loading backups…" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Backup & Restore"
        subtitle="Keep your data safe with regular backups"
        actions={
          <Button variant="secondary" onClick={refreshList}>
            <RefreshCw size={15} />
            Refresh
          </Button>
        }
      />

      {/* ---------- 1. Backup Now ---------- */}
      <section className="mb-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">Backup Now</h2>
        <p className="mt-0.5 text-sm text-slate-500">Create a snapshot of the current database.</p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button onClick={() => backupNow()} disabled={busy !== null}>
            <DatabaseBackup size={15} />
            {busy === 'now' ? 'Backing up…' : 'Backup Now'}
          </Button>
          <Button variant="secondary" onClick={backupToFolder} disabled={busy !== null}>
            <FolderOpen size={15} />
            {busy === 'folder' ? 'Backing up…' : 'Backup to folder…'}
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Backup folder</p>
            <p className="mt-0.5 truncate font-mono text-sm text-slate-700" title={effectiveFolder}>
              {effectiveFolder || '—'}
            </p>
          </div>
          <Button variant="secondary" onClick={revealFolder} disabled={!defaultPath}>
            <FolderOpen size={15} />
            Open folder
          </Button>
        </div>
      </section>

      {/* ---------- 2. Backups ---------- */}
      <section className="mb-6 rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Backups</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {backups.length} backup{backups.length === 1 ? '' : 's'} found
            </p>
          </div>
          <Button variant="ghost" onClick={refreshList}>
            <RefreshCw size={15} />
            Refresh
          </Button>
        </div>

        {backups.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={DatabaseBackup}
              title="No backups yet"
              message="Select Backup Now to create your first backup."
            />
          </div>
        ) : (
          <div className="thin-scroll mt-4 overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th scope="col" className="px-4 py-3 text-left">File name</th>
                  <th scope="col" className="px-4 py-3 text-left">Date</th>
                  <th scope="col" className="px-4 py-3 text-right">Size</th>
                  <th scope="col" className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {backups.map((b) => (
                  <tr key={b.path} className="hover:bg-slate-50">
                    <td className="max-w-[320px] truncate px-4 py-2.5 font-mono text-slate-700" title={b.path}>
                      {b.name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                      {localDateTime(b.modified_at, settings?.date_format)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-slate-600">
                      {humanSize(b.size_bytes)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button variant="ghost" onClick={() => revealFile(b.path)} title="Reveal in folder">
                          <Eye size={15} />
                          Reveal
                        </Button>
                        <Button
                          variant="danger"
                          onClick={() => restore(b)}
                          disabled={busy !== null}
                          title="Restore this backup"
                        >
                          <RotateCcw size={15} />
                          {busy === b.path ? 'Restoring…' : 'Restore'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ---------- 4. Backup Settings ---------- */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">Backup Settings</h2>
        <p className="mt-0.5 text-sm text-slate-500">Control automatic backups and retention.</p>

        {form && settings && (
          <div className="mt-4 space-y-4">
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-green-600"
                checked={form.auto_backup_daily}
                onChange={(e) => setForm({ ...form, auto_backup_daily: e.target.checked })}
              />
              <span>
                <span className="block text-sm font-medium text-slate-700">Automatic daily backup</span>
                <span className="block text-xs text-slate-400">Take a backup automatically once a day when the app starts.</span>
              </span>
            </label>

            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-green-600"
                checked={form.backup_on_exit}
                onChange={(e) => setForm({ ...form, backup_on_exit: e.target.checked })}
              />
              <span>
                <span className="block text-sm font-medium text-slate-700">Backup on exit</span>
                <span className="block text-xs text-slate-400">Take a backup when the application closes.</span>
              </span>
            </label>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field
                label="Backup folder"
                hint="Leave blank to use the default backup folder."
              >
                <div className="flex gap-2">
                  <Input
                    value={form.backup_dir}
                    placeholder={defaultPath || 'Default backup folder'}
                    onChange={(e) => setForm({ ...form, backup_dir: e.target.value })}
                  />
                  <Button
                    variant="secondary"
                    className="shrink-0"
                    onClick={async () => {
                      try {
                        const dir = await api.dialogs.pickFolder('Choose backup folder');
                        if (dir) setForm({ ...form!, backup_dir: dir });
                      } catch (e) {
                        toast.error(errMessage(e));
                      }
                    }}
                  >
                    Browse…
                  </Button>
                </div>
              </Field>

              <Field
                label="Backups to keep"
                hint="Oldest backups beyond this count are deleted automatically (0 = keep all)."
              >
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={form.backup_keep}
                  onChange={(e) => setForm({ ...form, backup_keep: e.target.value })}
                />
              </Field>
            </div>

            <div className="flex justify-end">
              <Button onClick={saveSettings} disabled={saving}>
                <Save size={15} />
                {saving ? 'Saving…' : 'Save Settings'}
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
