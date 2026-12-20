<template>
  <div class="ig-row" :style="{ gap: separation + 'px' }">
    <template v-for="(code, i) in codes" :key="i + code">
      <InfographicGlyph v-if="isGlyph(code)" :code="code" :scale="scale" />
      <span
        v-else
        class="ig-text"
        :style="{ fontSize: textSize + 'px', minHeight: Math.round(26 * scale) + 'px' }"
      >{{ code }}</span>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import InfographicGlyph from './InfographicGlyph.vue'
import { isGlyph } from '../../utils/featureIconography'

// One row of codes, like FeatureIconRow.gd: pictures and numbers in order, separation 3.
// Numbers: Rubik Bold #594539 — 19 on the card, 15 at 0.8, 14 at 0.75 (the game's
// FeatureIconText / Card80 / Small label settings).
const TEXT_SIZES = { 1: 19, 0.8: 15, 0.75: 14 }

const props = defineProps({
  codes: { type: Array, required: true },
  scale: { type: Number, default: 1 },
  separation: { type: Number, default: 3 }
})

const textSize = computed(() => TEXT_SIZES[props.scale] ?? Math.round(19 * props.scale))
</script>

<style scoped>
.ig-row {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: nowrap;
  white-space: nowrap;
}

.ig-text {
  display: inline-flex;
  align-items: center;
  font-family: "FCM Rubik", Rubik, system-ui, sans-serif;
  font-weight: 700;
  color: #594539;
  line-height: 1;
}
</style>
