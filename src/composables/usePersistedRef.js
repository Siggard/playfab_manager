import { ref, watch } from 'vue'

// A ref that survives a page reload: the editor's navigation (section, open bundle,
// filters) is kept in localStorage so the user lands where they left off.
const PREFIX = 'fcm-editor-ui:'

export function usePersistedRef(key, fallback, isValid = () => true) {
  let initial = fallback
  try {
    const raw = localStorage.getItem(PREFIX + key)
    if (raw !== null) {
      const parsed = JSON.parse(raw)
      if (typeof parsed === typeof fallback || fallback === null) {
        if (isValid(parsed)) initial = parsed
      }
    }
  } catch {
    // Unreadable value: start from the fallback
  }

  const value = ref(initial)
  watch(value, v => {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(v))
    } catch {
      // Storage full or disabled: navigation just won't persist
    }
  })
  return value
}
