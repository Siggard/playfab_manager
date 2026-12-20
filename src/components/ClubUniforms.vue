<template>
  <div class="uniforms">
    <div v-for="slot in SLOTS" :key="slot.key" class="uniform-slot">
      <div
        class="uniform-frame"
        :class="{ empty: !previews[slot.key] }"
        :title="pathOf(slot.key) || 'Нет картинки'"
      >
        <img v-if="previews[slot.key]" :src="previews[slot.key]" :alt="slot.label" />
        <span v-else class="uniform-missing">{{ pathOf(slot.key) ? 'нет файла' : '—' }}</span>
      </div>
      <div class="uniform-meta">
        <span class="uniform-label">{{ slot.label }}</span>
        <code class="uniform-path">{{ pathOf(slot.key) || 'не задано' }}</code>
        <label class="uniform-btn" :title="`Записать картинку в ${targetPath(slot)} и прописать ${slot.key}`">
          {{ pathOf(slot.key) ? 'Заменить' : 'Загрузить' }}
          <input type="file" accept="image/*" hidden @change="upload(slot, $event)" />
        </label>
        <span v-if="errors[slot.key]" class="uniform-error">{{ errors[slot.key] }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, watch, onUnmounted } from 'vue'
import { usePlayFabData } from '../composables/usePlayFabData'
import { useImageManager } from '../composables/useImageManager'

// A club's kit: CustomData.uniform_light / uniform_dark, paths under images/content
// like imagePath. The game picks the variant by the player's CustomData.skin_tone.
const SLOTS = [
  { key: 'uniform_light', label: 'Светлая кожа', suffix: '' },
  { key: 'uniform_dark', label: 'Тёмная кожа', suffix: '_dark' }
]

const props = defineProps({
  clubId: { type: String, required: true }
})

const { state, updateEntity } = usePlayFabData()
const { getImagePreview, writeImage, extFromFile, imageRootKey } = useImageManager()

const club = computed(() => state.entities.find(e => e.ItemId === props.clubId) || null)
const data = computed(() => {
  try {
    const parsed = JSON.parse(club.value?.CustomData || '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
})

const previews = reactive({ uniform_light: null, uniform_dark: null })
const errors = reactive({ uniform_light: '', uniform_dark: '' })

function pathOf(key) {
  return typeof data.value[key] === 'string' ? data.value[key] : ''
}

// Keep an existing file name; a new one follows uniform/<club_id>[_dark].<ext>
function targetPath(slot, file) {
  const current = pathOf(slot.key)
  const ext = file ? extFromFile(file) : 'png'
  if (current && current.toLowerCase().endsWith(`.${ext}`)) return current
  return `uniform/${props.clubId}${slot.suffix}.${ext}`
}

async function loadPreviews() {
  for (const slot of SLOTS) {
    if (previews[slot.key]) URL.revokeObjectURL(previews[slot.key])
    previews[slot.key] = await getImagePreview(pathOf(slot.key))
  }
}

watch(
  () => [pathOf('uniform_light'), pathOf('uniform_dark'), imageRootKey.value],
  loadPreviews,
  { immediate: true }
)

onUnmounted(() => {
  for (const slot of SLOTS) if (previews[slot.key]) URL.revokeObjectURL(previews[slot.key])
})

async function upload(slot, event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file || !club.value) return
  errors[slot.key] = ''
  try {
    const path = await writeImage(file, targetPath(slot, file))
    const next = { ...data.value, [slot.key]: path }
    updateEntity(props.clubId, { CustomData: JSON.stringify(next) })
    await loadPreviews()
  } catch (e) {
    errors[slot.key] = e.message
  }
}
</script>

<style scoped>
.uniforms {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.uniform-slot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px 4px 4px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
}

.uniform-frame {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 4px;
  overflow: hidden;
}

.uniform-frame img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.uniform-frame.empty {
  border-style: dashed;
}

.uniform-missing {
  font-size: 10px;
  color: #94a3b8;
  text-align: center;
}

.uniform-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}

.uniform-label {
  font-size: 11px;
  color: #475569;
}

.uniform-path {
  font-size: 10px;
  color: #94a3b8;
}

.uniform-btn {
  font-size: 11px;
  color: #2563eb;
  cursor: pointer;
}

.uniform-btn:hover {
  text-decoration: underline;
}

.uniform-error {
  font-size: 10px;
  color: #b91c1c;
}
</style>
