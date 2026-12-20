import { ref, watch } from 'vue'
import { getProjectFile, gameProjectName, gameProjectPermission } from './useGameProject'

// Pictures and fonts of the connected game project, for the card previews
// (infographic glyphs, card papers). Cached per path; the cache resets when the
// project folder or its permission changes.

const cache = new Map() // path → Promise<{ url, width, height } | null>
// Bumps whenever the cache was reset — previews watch it to reload
export const assetsVersion = ref(0)

watch([gameProjectName, gameProjectPermission], () => {
  for (const p of cache.values()) p.then(a => a && URL.revokeObjectURL(a.url))
  cache.clear()
  fontsPromise = null
  assetsVersion.value++
})

// { url, width, height } of a project picture (natural pixel size), or null
export function loadProjectImage(path) {
  if (!cache.has(path)) {
    cache.set(path, (async () => {
      const file = await getProjectFile(path)
      if (!file) return null
      const url = URL.createObjectURL(file)
      const size = await new Promise(resolve => {
        const img = new Image()
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight })
        img.onerror = () => resolve(null)
        img.src = url
      })
      if (!size) {
        URL.revokeObjectURL(url)
        return null
      }
      return { url, ...size }
    })())
  }
  return cache.get(path)
}

// The card fonts under the family «FCM Rubik»: 400, 700, 700 italic
export const CARD_FONT = '"FCM Rubik", Rubik, system-ui, sans-serif'
const FONT_FILES = [
  { file: 'fonts/Rubik-Regular.ttf', weight: '400', style: 'normal' },
  { file: 'fonts/Rubik-Bold.ttf', weight: '700', style: 'normal' },
  { file: 'fonts/Rubik-BoldItalic.ttf', weight: '700', style: 'italic' }
]
let fontsPromise = null
const added = new Set()

export function loadCardFonts() {
  if (!fontsPromise) {
    fontsPromise = Promise.all(FONT_FILES.map(async f => {
      if (added.has(f.file)) return true
      const file = await getProjectFile(f.file)
      if (!file) return false
      const face = new FontFace('FCM Rubik', await file.arrayBuffer(), { weight: f.weight, style: f.style })
      await face.load()
      document.fonts.add(face)
      added.add(f.file)
      return true
    })).then(r => r.every(Boolean)).catch(() => false)
  }
  return fontsPromise
}

// A reactive project picture: ref → { url, width, height } | null, reloaded when the
// path (getter) or the project folder changes
export function useProjectImage(getPath) {
  const asset = ref(null)
  watch(
    () => [getPath(), assetsVersion.value],
    async ([path]) => {
      asset.value = path ? await loadProjectImage(path) : null
    },
    { immediate: true }
  )
  return asset
}
