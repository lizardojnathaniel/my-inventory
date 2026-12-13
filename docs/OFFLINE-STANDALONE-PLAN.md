# Pioneer 1 Warehouse — Offline + Standalone Development

## Safety rules

- Keep `main` as the currently deployed HTML/PWA application until the new implementation passes acceptance tests.
- Do not change Firebase project configuration, Firestore collection names, authentication identities, Firestore rules, Cloudinary configuration, or existing inventory data as part of the offline foundation.
- Develop on `pioneer-offline-development`; merge only reviewed and tested changes.
- Back up/export existing data before any migration or schema change.
- Preserve the existing phone/PWA experience and JNL login branding.

## Current architecture observed (baseline)

- `index.html` is the main application.
- Inventory is currently persisted in localStorage under `rig-inv-v1`.
- The app already has Firestore snapshot listening and a master-role synchronization routine.
- The current sync routine compares whole-item canonical snapshots and writes/deletes item documents in Firestore batches.
- `sw.js` caches the app shell and selected external libraries for the PWA.
- `manifest.webmanifest` declares standalone display mode.
- The current Electron main process loads the hosted GitHub Pages URL, so it is not yet a self-contained offline desktop app.
- Electron updater and GitHub publishing configuration already exist, but release publishing must be tested independently.

## Target architecture

### 1. Shared application

Keep the existing HTML application as the shared UI and retain the existing Firestore and Cloudinary services. Avoid a parallel desktop-only inventory implementation.

### 2. Local-first persistence

Introduce a versioned IndexedDB storage layer behind a small repository interface. Keep a read/backup compatibility path for existing localStorage data. Do not delete old local data until migration is verified and a backup is available.

### 3. Durable sync outbox

Record each local mutation as a durable queued operation with a unique operation ID, entity ID, operation type, timestamps, device ID, and schema version. Retry safely after reconnect. Use idempotency and conflict detection; do not silently overwrite concurrent offline edits. Deletions must be represented explicitly and protected from empty-cache bulk deletion.

### 4. Offline behavior

Cache the app shell and previously viewed data. Support offline viewing and locally queued inventory operations. Authentication must still respect the existing Firebase identity/security model; do not treat a locally cached password hash as proof of current server authorization. Cloudinary uploads remain queued until online.

### 5. Desktop packaging

Package the application files inside Electron and serve them through a restricted custom protocol. Do not load remotely hosted application JavaScript into a privileged renderer. Keep context isolation, renderer sandboxing, Node integration disabled, restrictive navigation and permission allowlists. External services use HTTPS.

### 6. Updates

Keep the mobile PWA update mechanism separate from Electron app updates. Electron releases must publish a valid version tag and the installer plus electron-updater metadata. Test update install/rollback behavior without touching user data.

## Phases

1. Protect: development branch, baseline documentation, backups and schema inventory.
2. Offline foundation: IndexedDB adapter, migration, outbox, conflict handling, offline request queue.
3. Desktop shell: package local HTML, safe protocol, permissions, camera/scanner verification.
4. Release pipeline: deterministic version/tag handling and installer/update metadata.
5. Acceptance testing: online/offline combinations, multi-device edits, reconnect, duplicate prevention, backup/restore.
6. Release: merge only after tests pass; keep current HTML deployment available throughout.

## Acceptance criteria

- Existing HTML/PWA continues to work during development.
- No existing Firestore documents or user accounts are removed or renamed.
- Previously stored local inventory migrates without loss and can be restored from backup.
- Offline operations survive app restart and sync exactly once after reconnect.
- Conflicting edits are surfaced for resolution rather than silently discarded.
- Desktop launches with no internet after initial install and local app package is present.
- iPhone/Android PWA remains supported.
- Desktop update does not erase local data or require a database migration.
