<template>
  <div class="dp">
    <div class="dp-toolbar">
      <span class="dp-caption">Плашка дебафа на карте игрока</span>
      <div class="dp-zoom">
        <button
          v-for="z in ZOOMS"
          :key="z"
          type="button"
          :class="{ active: zoom === z }"
          @click="zoom = z"
        >{{ z }}×</button>
      </div>
    </div>

    <div v-if="!projectReady" class="dp-hint">
      Подключите папку проекта игры (📂 вверху): подложка, значки и шрифты берутся из неё.
    </div>

    <div class="dp-stage" :style="{ zoom }">
      <div class="plate" ref="plate" :style="plateStyle">
        <div class="plate-row">
          <div class="plate-text">
            <div class="plate-title-box">
              <div class="plate-title">{{ name || 'Без названия' }}</div>
              <img v-if="underline" :src="underline.url" class="plate-underline" alt="" />
            </div>
            <CardRichText
              :text="description"
              :font-size="12"
              :line-height="1.05"
              color="#483128"
              :glyph-scale="glyphScale"
            />
          </div>
          <img v-if="picture" :src="picture.url" class="plate-image" alt="" />
        </div>
      </div>
    </div>

    <ul v-if="notes.length > 0" class="dp-notes">
      <li v-for="(n, i) in notes" :key="i" :class="n.severity">{{ n.message }}</li>
    </ul>
    <p class="dp-help">
      Значок иконографики прямо в тексте — код в фигурных скобках, тот же, что в icons:
      <code>На выезде {op:minus}{1}{stat:power}</code>. С двоеточием — картинка, без — жирный текст.
    </p>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import CardRichText from './CardRichText.vue'
import { cardTextCodes } from '../../utils/cardRichText'
import { isGlyph } from '../../utils/featureIconography'
import { useProjectImage, loadCardFonts, assetsVersion } from '../../composables/useProjectAssets'
import { gameProjectName, gameProjectPermission } from '../../composables/useGameProject'
import { usePersistedRef } from '../../composables/usePersistedRef'

// Debuff plate as PlayerCard.tscn draws it: 188 × 54 minimum, open.png as a 9-slice
// (×4, margins 40 → 10 px), margins 7 / 5 / 6 / 5, title Rubik BoldItalic 11 #483128 with
// underline 91 × 4, text Rubik 12 line_separation −1, picture 56 × 42 to the right.
const ZOOMS = [1, 2, 3]
const MIN_HEIGHT = 54
// Inline glyphs: half the card-field size, as CardRichText.gd draws them (power 11×13).
// The game uses the pre-shrunk set images/infographic_text; the preview scales the main one.
const glyphScale = 0.5

const props = defineProps({
  name: { type: String, default: '' },
  description: { type: String, default: '' },
  imagePath: { type: String, default: '' }
})

const zoom = usePersistedRef('preview.zoom', 2, v => ZOOMS.includes(v))
const projectReady = computed(() => !!gameProjectName.value && gameProjectPermission.value)

const plateImg = useProjectImage(() => 'images/player/debuff_plate/open.png')
const underline = useProjectImage(() => 'images/player/debuff_plate/title_underline.png')
const picture = useProjectImage(() => (props.imagePath ? `images/content/${props.imagePath}` : ''))

const plateStyle = computed(() => ({
  borderImage: plateImg.value ? `url(${plateImg.value.url}) 40 fill / 10px stretch` : 'none',
  background: plateImg.value ? 'transparent' : '#f3ead7'
}))

const plate = ref(null)
const height = ref(0)
let observer = null
onMounted(() => {
  loadCardFonts()
  observer = new ResizeObserver(() => { height.value = plate.value?.offsetHeight || 0 })
  if (plate.value) observer.observe(plate.value)
})
onUnmounted(() => observer?.disconnect())
watch(assetsVersion, () => nextTick(() => { height.value = plate.value?.offsetHeight || 0 }))

const notes = computed(() => {
  const list = []
  if (height.value > MIN_HEIGHT) {
    list.push({ severity: 'info', message: `Плашка выросла до ${height.value} px (на карте место под 54)` })
  }
  const textCodes = cardTextCodes(props.description).filter(c => !isGlyph(c))
  if (textCodes.length > 0) {
    list.push({
      severity: 'info',
      message: `Без двоеточия, поэтому текстом: ${textCodes.map(c => `{${c}}`).join(' ')}`
    })
  }
  return list
})
</script>

<style scoped>
.dp {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #f8fafc;
  padding: 10px;
}

.dp-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}

.dp-caption {
  font-size: 12px;
  color: #475569;
}

.dp-zoom {
  margin-left: auto;
  display: inline-flex;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  overflow: hidden;
}

.dp-zoom button {
  padding: 2px 8px;
  border: none;
  background: white;
  font-size: 11px;
  cursor: pointer;
}

.dp-zoom button + button {
  border-left: 1px solid #cbd5e1;
}

.dp-zoom button.active {
  background: #2563eb;
  color: white;
}

.dp-hint {
  font-size: 12px;
  color: #b45309;
  margin-bottom: 8px;
}

.dp-stage {
  overflow: auto;
  padding: 4px;
}

.plate {
  width: 188px;
  min-height: 54px;
  box-sizing: border-box;
  border-style: solid;
  border-width: 10px;
  border-color: transparent;
}

/* 10 px of the border are part of the plate; content margins 7/5/6/5 count from its edge */
.plate-row {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: -5px -4px -5px -3px;
  min-height: 44px;
}

.plate-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.plate-title-box {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.plate-title {
  font-family: "FCM Rubik", Rubik, system-ui, sans-serif;
  font-weight: 700;
  font-style: italic;
  font-size: 11px;
  line-height: 1.1;
  color: #483128;
  text-transform: uppercase;
}

.plate-underline {
  width: 91px;
  height: 4px;
}

.plate-image {
  width: 56px;
  height: 42px;
  object-fit: contain;
  flex: none;
}

.dp-notes {
  margin: 8px 0 0;
  padding-left: 18px;
  font-size: 12px;
  color: #64748b;
}

.dp-help {
  margin: 8px 0 0;
  font-size: 11px;
  color: #64748b;
}

.dp-help code {
  background: #eef2f7;
  padding: 0 4px;
  border-radius: 3px;
}
</style>
