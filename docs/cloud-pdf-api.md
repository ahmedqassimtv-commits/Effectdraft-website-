# Cloud storage + PDFDraft documents API

Owner decision 2026-12-21. Backend in `src/worker.js` + migration
`0018_user_files.sql`; pages are Files + PDFDraft in the account shell
(`src3/build.py`, `cloud-files.js`, `pdf-core.js`, `pdfdraft.js`). PDF page
previews are blob: iframes, so the CSP allows `frame-src blob:` (and
`img-src blob:` for extracted images) in `src3/protect.py` and the Worker's
`PAGE_CSP`. Draft AI is separate: see `docs/draft-ai.md`.

## Storage model

- Metadata: D1 table `user_files`
  (`id, user_id, name, size, mime, r2_key, starred, created_at, updated_at`).
- Bytes: R2 under `users/<user_id>/<file_id>/<random>-<name>` in the `CLOUD`
  bucket if that binding is added, otherwise the existing `DOWNLOADS` bucket
  (`effectdraft-downloads`, already in `wrangler.jsonc`). Pick one before
  launch: files do not move between buckets by themselves.
- Limits: **500 MB per user, 100 MB per file, 1000 files**, 120
  uploads/replaces/duplicates per hour per user.
- Quota is reserved atomically: the metadata row is inserted with a
  conditional `INSERT ... SELECT ... WHERE used + size <= quota` before the
  upload streams, so concurrent uploads cannot overshoot. A failed upload
  deletes the row and any partial object.
- Type check is three-layer: extension allowlist (documents, images, audio,
  video, archives, fonts, common creative/project formats; **no executables,
  scripts or HTML**), declared-MIME agreement, and magic-byte sniffing of the
  first bytes actually received (executable magic is rejected under any
  extension; PDFs must start `%PDF-` and end with a `%%EOF` trailer).
- Every route requires a session cookie for a **verified, unbanned** account
  (owner bypasses only the verified check). Rows are always scoped by
  `user_id`; another user's file id returns the same 404 as a missing file.
  Writes with an `Origin` header must be same-host (CSRF).

## Cloud routes

| Route | What |
| --- | --- |
| `GET /api/cloud` | Limits, allowed extensions, usage |
| `GET /api/cloud/usage` | `{ usage: { usedBytes, quotaBytes, remainingBytes, fileCount, maxFiles, maxFileBytes } }` |
| `GET /api/cloud/files?q=&starred=1&sort=newest\|oldest\|name\|size\|starred&limit=&offset=` | List (limit ≤ 200) + usage |
| `POST /api/cloud/files` | Upload: multipart field `file` (optional `name`, `starred=1`), **or** raw body with `Content-Length` + `?name=file.pdf` (or `X-File-Name` header) + file `Content-Type`. Raw is preferred for large files (streamed, not buffered). `201 { file, usage }` |
| `GET /api/cloud/files/:id` | Metadata + usage |
| `GET\|HEAD /api/cloud/files/:id/download` | Download; Range/resume + ETag supported. Attachment by default; `?inline=1` inlines only PDF/raster images (never SVG) |
| `PUT /api/cloud/files/:id/content` | Replace content (same upload forms; same extension required). Uploads to a fresh key, then swaps the row, so a failed save keeps the old version |
| `PATCH /api/cloud/files/:id` | `{ starred?: boolean, name?: string }` (rename keeps the extension) |
| `PATCH /api/cloud/files/:id/starred` | `{ starred: boolean }` |
| `POST /api/cloud/files/:id/star` / `.../unstar` | Convenience star toggles |
| `POST /api/cloud/files/:id/duplicate` | Copy inside the quota |
| `DELETE /api/cloud/files/:id` | Delete object + row |
| `POST /api/cloud/files/delete` | Bulk delete `{ ids: [...] }` (≤ 100, own files only) |

File object: `{ id, name, size, mime, ext, starred, createdAt, updatedAt, downloadUrl }`.
`/api/me` also returns `cloud: <usage>` (null until migration 0018 is applied),
account export includes cloud file metadata, and account deletion deletes the
user's R2 objects and rows.

Errors: `401 signin`, `403 unverified` (+ `verifyUrl`), `404 not_found`,
`411 length_required` (raw upload without Content-Length),
`413 file_too_large | quota_exceeded | too_many_files` (+ usage),
`415 unsupported_type | type_mismatch | pdf_only`, `429 locked`,
`502 storage_failed`, `503 cloud_not_configured` (no R2 binding) /
`503 cloud_not_ready` (migration 0018 not applied yet).

## PDFDraft routes (same store, PDF-only)

| Route | What |
| --- | --- |
| `GET /api/pdf` | Capabilities + usage (`serverProcessing: false`) |
| `GET /api/pdf/documents` | List PDFs only (same query params as cloud list) |
| `POST /api/pdf/documents` | Upload a PDF (multipart or raw; magic + `%%EOF` verified) |
| `GET /api/pdf/documents/:id` | Metadata |
| `GET\|HEAD /api/pdf/documents/:id/download` | Inline by default (for the viewer), `?download=1` for attachment; Range supported |
| `PUT /api/pdf/documents/:id/content` | Save an edited PDF back over the same document |
| `PATCH /api/pdf/documents/:id` (+ `/starred`, `/star`, `/unstar`, `/duplicate`) | Star/rename/copy |
| `DELETE /api/pdf/documents/:id` | Delete |

**Not included:** server-side PDF processing (merge, split, compress,
convert, OCR, signing). The Worker has no PDF library and this change adds no
dependency; PDFDraft edits locally/in the app and saves the result through
`PUT .../content`. Adding merge/compress later means choosing a PDF library
that runs in Workers (bundle size + licence) or an external service — an
owner decision.

## Deploy checklist

1. Apply migration 0018 to the remote D1 database
   (`wrangler d1 migrations apply effectdraft-db --remote`) — before or with
   the deploy; until then the routes answer `503 cloud_not_ready` and
   `/api/me` reports `cloud: null`.
2. The R2 bucket behind `DOWNLOADS` (`effectdraft-downloads`) holds user
   files under `users/...` unless a dedicated `CLOUD` binding is added
   before launch. Files do not move between buckets by themselves.
3. After deploy, test with a verified account: upload (multipart + raw),
   list, download with Range, star, rename, replace, duplicate, delete,
   quota rejection, unverified 403, and another user's id → 404.
4. Privacy/terms copy covers cloud files and Draft AI (updated 2026-12-21).
