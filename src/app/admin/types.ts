/** Shared types for the admin workspace and its modals. */

export interface AdminPack {
  id: string
  name: string
  description: string | null
  isPublic: boolean
  isActive: boolean
  adult: boolean
  sortOrder: number
  templateCount: number
  activeTemplateCount: number
}

export interface PackFormValues {
  name: string
  description: string
  isPublic: boolean
  isActive: boolean
  adult: boolean
}
