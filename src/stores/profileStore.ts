import { create } from 'zustand'

/**
 * Shared local-profile state (the user's name from the name screen).
 * Used by the sidebar footer, the name screen and Settings → Account so
 * everything reflects the same value.
 */
interface ProfileState {
  userName: string
  loaded: boolean
  /** Read the name from local profile settings. */
  load: () => Promise<void>
  /** Persist the name and update the store. */
  setName: (name: string) => Promise<void>
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  userName: '',
  loaded: false,

  load: async () => {
    if (get().loaded) return
    try {
      const result = await window.electronAPI?.getProfileSettings()
      const saved = result?.data?.userName
      set({ userName: typeof saved === 'string' ? saved : '', loaded: true })
    } catch {
      set({ loaded: true })
    }
  },

  setName: async (name) => {
    const trimmed = name.trim()
    await window.electronAPI?.mergeProfileSettings({ userName: trimmed })
    set({ userName: trimmed, loaded: true })
  },
}))
