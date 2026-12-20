<template>
  <img
    v-if="asset"
    class="ig-glyph"
    :src="asset.url"
    :alt="code"
    :style="{ width: size.w + 'px', height: size.h + 'px' }"
  />
  <span v-else-if="loaded" class="ig-missing" :title="`Нет картинки ${glyphPath(code)}`">{{ name }}</span>
  <span v-else class="ig-pending" :style="{ width: '8px' }"></span>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { glyphPath } from '../../utils/featureIconography'
import { loadProjectImage, assetsVersion } from '../../composables/useProjectAssets'

// One iconography picture, sized like FeatureIconGlyph.gd: every picture is exported ×4 to
// its size on the card, so it stands at a quarter of its pixels. A size set (0.8 / 0.75)
// has its own pictures of the same density; missing there — the main one, scaled.
// No picture at all — the code in red, as the game draws it.
const TEXTURE_DENSITY = 4
const SET_DIRS = { 1: 'images/infographic', 0.8: 'images/infographic_s80', 0.75: 'images/infographic_small' }

const props = defineProps({
  code: { type: String, required: true },
  scale: { type: Number, default: 1 }
})

const asset = ref(null)
const used = ref(1) // scale still to apply to the loaded picture
const loaded = ref(false)

const name = computed(() => props.code.slice(props.code.indexOf(':') + 1))

watch(
  () => [props.code, props.scale, assetsVersion.value],
  async () => {
    loaded.value = false
    const setDir = SET_DIRS[props.scale]
    let a = null
    if (setDir && props.scale !== 1) {
      a = await loadProjectImage(glyphPath(props.code, setDir))
      used.value = 1
    }
    if (!a) {
      a = await loadProjectImage(glyphPath(props.code))
      used.value = props.scale
    }
    asset.value = a
    loaded.value = true
  },
  { immediate: true }
)

const size = computed(() => ({
  w: Math.round((asset.value?.width || 0) / TEXTURE_DENSITY * used.value),
  h: Math.round((asset.value?.height || 0) / TEXTURE_DENSITY * used.value)
}))

</script>

<style scoped>
.ig-glyph {
  display: block;
  flex: none;
}

.ig-missing {
  color: #c0392b;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}
</style>
