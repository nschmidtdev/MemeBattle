'use client'

import { useState } from 'react'
import { UPLOAD_ACCEPT } from '@/lib/images'
import { useEscapeClose } from './useEscapeClose'
import type { AdminPack } from './types'

export default function NewTemplateModal({
  packs,
  defaultPackId,
  lockPack,
  onClose,
  onSubmit,
}: {
  packs: AdminPack[]
  defaultPackId: string
  lockPack: boolean
  onClose: () => void
  onSubmit: (packId: string, name: string, file: File) => Promise<void>
}) {
  const [packId, setPackId] = useState(defaultPackId)
  const [name, setName] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEscapeClose(onClose, !busy)

  const selectedPack = packs.find((p) => p.id === packId) ?? null
  const fileName = file?.name ?? ''

  const submit = async () => {
    if (busy) return
    const trimmed = name.trim()
    if (!trimmed || !file || !packId) return
    setBusy(true)
    setError(null)
    try {
      await onSubmit(packId, trimmed, file)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add template')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-template-title"
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-line bg-card shadow-2xl sm:rounded-2xl"
      >
        <div className="flex flex-none items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 id="new-template-title" className="text-lg font-bold">
              New template
            </h2>
            <p className="text-xs text-dim">
              {lockPack ? `Add to "${selectedPack?.name ?? 'pack'}".` : 'Upload an image and assign it to a pack.'}
            </p>
          </div>
          <button className="ghost px-2 py-1" onClick={onClose} disabled={busy} aria-label="Close dialog">
            ✕
          </button>
        </div>

        <form
          className="min-h-0 flex-1 overflow-y-auto p-4"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          {error && (
            <div className="error-banner mb-0 flex items-start justify-between gap-2" role="alert">
              <span className="min-w-0">{error}</span>
              <button type="button" className="ghost shrink-0 px-2 py-0.5 text-xs" onClick={() => setError(null)}>
                ✕
              </button>
            </div>
          )}

          <div className="grid gap-3">
            {lockPack ? (
              <p className="text-xs text-dim">
                Pack: <span className="font-semibold text-ink">{selectedPack?.name ?? '—'}</span>
              </p>
            ) : (
              <label className="block text-xs text-dim">
                Pack
                <select
                  value={packId}
                  onChange={(e) => setPackId(e.target.value)}
                  className="mt-1 w-full"
                  required
                >
                  {packs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block text-xs text-dim">
              Name
              <input
                autoFocus
                value={name}
                maxLength={60}
                required
                placeholder="Template name"
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full"
              />
            </label>

            <label className="block text-xs text-dim">
              Image
              <input
                type="file"
                accept={UPLOAD_ACCEPT}
                required
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="mt-1 w-full"
              />
              {fileName && <span className="mt-1 block truncate text-[11px] text-dim">{fileName}</span>}
            </label>
          </div>
        </form>

        <div className="flex flex-none flex-wrap items-center justify-end gap-2 border-t border-line bg-card2/40 px-4 py-3">
          <button className="ghost" type="button" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            className="primary"
            type="button"
            disabled={!name.trim() || !file || !packId || busy}
            onClick={submit}
          >
            {busy ? 'Adding…' : 'Add template'}
          </button>
        </div>
      </div>
    </div>
  )
}
