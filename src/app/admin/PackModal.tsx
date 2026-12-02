'use client'

import { useState } from 'react'
import { useEscapeClose } from './useEscapeClose'
import type { AdminPack, PackFormValues } from './types'

export default function PackModal({
  pack,
  onClose,
  onSubmit,
}: {
  pack: AdminPack | null
  onClose: () => void
  onSubmit: (values: PackFormValues) => Promise<void>
}) {
  const [name, setName] = useState(pack?.name ?? '')
  const [description, setDescription] = useState(pack?.description ?? '')
  const [isPublic, setIsPublic] = useState(pack?.isPublic ?? true)
  const [isActive, setIsActive] = useState(pack?.isActive ?? true)
  const [adult, setAdult] = useState(pack?.adult ?? false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEscapeClose(onClose, !busy)

  const submit = async () => {
    if (busy || !name.trim()) return
    setBusy(true)
    setError(null)
    try {
      await onSubmit({ name, description, isPublic, isActive, adult })
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed')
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
        aria-labelledby="pack-modal-title"
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-line bg-card shadow-2xl sm:rounded-2xl"
      >
        <div className="flex flex-none items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 id="pack-modal-title" className="text-lg font-bold">
              {pack ? 'Edit pack' : 'New pack'}
            </h2>
            <p className="text-xs text-dim">
              {pack ? 'Rename this pack or change its visibility.' : 'Create a pack, then add templates to it.'}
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
            <label className="block text-xs text-dim">
              Name
              <input
                autoFocus
                value={name}
                maxLength={60}
                required
                placeholder="Pack name"
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full"
              />
            </label>
            <label className="block text-xs text-dim">
              Description (optional)
              <textarea
                value={description}
                maxLength={140}
                rows={3}
                placeholder="Short description for players"
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full resize-y"
              />
            </label>
            <div>
              <label className="checkbox-row">
                <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
                <span>Public (players can pick this pack)</span>
              </label>
              {pack && (
                <label className="checkbox-row">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                  <span>Active (available in the game)</span>
                </label>
              )}
              {!pack && <p className="mt-1 text-[11px] text-dim">New packs start active.</p>}
            </div>
            <div className="rounded-xl border border-rose/40 bg-rose/5 px-3 py-2.5">
              <label className="checkbox-row">
                <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
                <span className="font-semibold text-rose">+18 / adult content</span>
              </label>
              <p className="ml-6 mt-0.5 text-[11px] leading-snug text-dim">
                Marks the pack as 18+. Every player must confirm their age when a lobby uses
                it — and is removed if they decline. Keep the content yourself: the bundle
                ships no adult templates.
              </p>
            </div>
          </div>
        </form>

        <div className="flex flex-none flex-wrap items-center justify-end gap-2 border-t border-line bg-card2/40 px-4 py-3">
          <button className="ghost" type="button" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            className="primary"
            type="button"
            disabled={!name.trim() || busy}
            onClick={submit}
          >
            {busy ? 'Saving…' : pack ? 'Save pack' : 'Add pack'}
          </button>
        </div>
      </div>
    </div>
  )
}
