# Backup & Restore Guide

Your business data lives in **one file**: the SQLite database. Protecting it is the single
most important operational task — this guide explains how the application does it for you
and what to do if something goes wrong.

---

## 1. Where things are

| Item | Default location |
|---|---|
| Live database | `%APPDATA%\Transport Management\transport.db` |
| Default backup folder | `%APPDATA%\Transport Management\backups\` |
| Custom backup folder | whatever you set in **Settings → Backup Settings → Backup folder** |
| Safety backups (made before every restore) | same backup folder, prefixed `transport-backup-…` |

Backup files are named:

```
transport-backup-YYYYMMDD-HHMMSSmmm.db
```

(milliseconds included so two backups taken in the same second can never overwrite each
other). Every backup is a **complete, standalone SQLite file** — it can be opened or
copied even while the app is running.

## 2. Automatic backup

Configure in **Settings → Backup & Restore → Backup Settings**:

| Setting | Effect |
|---|---|
| **Automatic daily backup** | On app start, a backup is created automatically if none exists for today. |
| **Backup on application exit** | A backup is created every time the app closes. |
| **Backup folder** | Custom location (external drive, network share, synced folder…). *Browse…* to pick it. |
| **Keep backups** | Retention count — oldest backups beyond this number are deleted automatically after each backup. `0` = keep all. |

## 3. Manual backup

On the **Backup & Restore** page:

- **Backup Now** — creates a backup in the current backup folder immediately.
- **Backup to folder…** — choose a destination (e.g. a pen drive) for this backup.
- **Open folder** — opens the backup folder in Windows Explorer.

Toast notifications confirm success (`Backup created: transport-backup-….db`) or explain
failures. Use **Refresh** to update the list.

## 4. The backup list

The page lists every backup with its name, date/time and size, plus actions:

- **Reveal** — show the file in Explorer (to copy it off the machine).
- **Restore** — recover the database from that file (see below).

## 5. Restoring — step by step

1. (Recommended) Note which backup you want — pick the newest one *before* the problem
   occurred.
2. Click **Restore** on that row.
3. The application **validates** the file first:
   - opens it read-only,
   - checks required tables exist (`bookings`, `payments`, `settings`),
   - runs SQLite `PRAGMA integrity_check`.
   Invalid files are rejected with a clear message and nothing is changed.
4. A confirmation dialog explains that the current database will be **replaced** and a
   **safety backup** will be taken first. Confirm to continue.
5. The application then, in order:
   1. creates a **safety backup** of your current data (named like any other backup),
   2. closes the database and removes stale WAL files,
   3. copies the chosen backup over the live database,
   4. reopens and runs schema migrations,
   5. reloads the interface.
6. A success toast tells you both the restore source **and** the safety-backup filename.

**Your current data can always be rolled back** — it is in the safety backup listed on the
same page.

## 6. Restore failed? Recovery checklist

| Situation | What to do |
|---|---|
| "Not a valid backup (missing table …)" | Wrong file selected — pick a `transport-backup-*.db` file. |
| "Integrity check failed" | The file is corrupt; try an older backup. |
| "Safety backup failed" (e.g. disk full) | Free disk space / fix the backup folder, then retry. Nothing was replaced. |
| App won't start after a crash | The database is intact (WAL recovers automatically on open). If the file itself is corrupt, reinstall is **not** needed — rename `transport.db`, launch the app (fresh DB created), then restore your best backup from the Backup page. |
| Lost all backups | Copy `transport.db` from any machine copy of `%APPDATA%\Transport Management\` — the app accepts it as a restore source after validation (or just replace the file with the app closed). |

## 7. Recommended backup practice

1. Set a **custom backup folder on a different physical drive** (or a synced/cloud folder).
2. Enable **Automatic daily backup** *and* **Backup on application exit**.
3. Keep the retention count around **30**.
4. Once a week, open the backup folder and confirm files are appearing (use *Reveal*).
5. For critical peace of mind, copy the whole backup folder to a USB drive monthly.

## 8. Technical notes (for administrators)

- Backups are taken after a `wal_checkpoint(TRUNCATE)`, so each `.db` file contains
  **all** committed data — no sidecar files needed.
- Restore is transactional from the user's perspective: validation happens before anything
  is touched, and the safety backup is created before the live file is replaced.
- The database is **never** stored inside the installation directory, so installing,
  upgrading or uninstalling the application never deletes business data.
- Audit trail: backup and restore operations are recorded in the `audit_logs` table
  (viewable via the IPC audit API).
