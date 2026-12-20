<template>
  <div class="fp">
    <div class="fp-toolbar">
      <span class="fp-source" :class="sourceClass">{{ sourceLabel }}</span>
      <label v-if="context === 'slot'" class="fp-opt">
        слот
        <select v-model.number="slotNumber">
          <option v-for="n in 6" :key="n" :value="n">{{ n }}</option>
        </select>
      </label>
      <div class="fp-zoom">
        <button
          v-for="z in ZOOMS"
          :key="z"
          type="button"
          :class="{ active: zoom === z }"
          @click="zoom = z"
        >{{ z }}×</button>
      </div>
    </div>

    <div v-if="!projectReady" class="fp-hint">
      Подключите папку проекта игры (📂 вверху): значки, бумага карт и шрифты берутся из неё.
    </div>

    <div class="fp-stage" :style="{ zoom }">
      <!-- Tactic card: %Infographic, x 12–276, y 36–110 on the 288×172 paper -->
      <div v-if="context === 'tactic'" class="card tactic-card">
        <img v-if="tacticPaper" :src="tacticPaper.url" class="card-paper" alt="" />
        <div class="tactic-field" ref="tacticField">
          <InfographicRow v-for="(row, i) in shownRows" :key="i" :codes="row" />
        </div>
      </div>

      <!-- Slot plaque: 288 × 33 per row, number + separator + rows at 0.75 -->
      <div v-else-if="context === 'slot'" class="plaque" :style="{ minHeight: plaqueHeight + 'px' }">
        <img v-if="plaquePaper" :src="plaquePaper.url" class="plaque-paper" alt="" :style="plaquePaperStyle" />
        <div class="plaque-content">
          <img v-if="slotNumberImg" :src="slotNumberImg.url" class="plaque-num" alt="" />
          <img v-if="separatorImg" :src="separatorImg.url" class="plaque-sep" alt="" />
          <div class="plaque-rows">
            <InfographicRow v-for="(row, i) in shownRows" :key="i" :codes="row" :scale="0.75" />
          </div>
        </div>
      </div>

      <!-- Player card: skill zone x 14–194, y 209–237; rows at 1.0, all at 0.8 if one is wider than 180 -->
      <div v-else-if="context === 'player'" class="card player-card">
        <img v-if="playerPaper" :src="playerPaper.url" class="card-paper" alt="" />
        <div class="skill-zone">
          <template v-if="rows.length > 0">
            <InfographicRow v-for="(row, i) in rows" :key="i" :codes="row" :scale="playerScale" :separation="3" />
          </template>
          <CardRichText v-else :text="description" :font-size="16" align="center" />
        </div>
        <!-- Off-card copy at 1.0 to measure the widest row -->
        <div class="measure" ref="measure" aria-hidden="true">
          <InfographicRow v-for="(row, i) in rows" :key="i" :codes="row" />
        </div>
      </div>
    </div>

    <ul v-if="notes.length > 0" class="fp-notes">
      <li v-for="(n, i) in notes" :key="i" :class="n.severity">{{ n.message }}</li>
    </ul>

    <!-- Catalog description, drawn with its {codes} as pictures -->
    <div v-if="description.trim()" class="fp-phrase">
      <span class="fp-caption">Описание (Description) — с кодами значков</span>
      <CardRichText :text="description" :font-size="14" />
    </div>

    <!-- FeatureText: popup over the tactic card and plaque caption; player skills have none -->
    <div v-if="context !== 'player'" class="fp-phrase">
      <span class="fp-caption">Фраза (всплывашка над картой, подпись плашки)</span>
      <template v-if="sentences.length > 0">
        <p v-for="(s, i) in sentences" :key="i">{{ s }}</p>
      </template>
      <template v-else>
        <p class="fp-muted">Фраза не собирается — игра покажет {{ description.trim() ? 'описание' : 'название' }}:</p>
        <CardRichText v-if="description.trim()" :text="description" :font-size="13" />
        <p v-else>{{ name || '—' }}</p>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import InfographicRow from './InfographicRow.vue'
import CardRichText from './CardRichText.vue'
import { featureRows, splitFeatureData } from '../../utils/featureIconography'
import { featureSentences } from '../../utils/featureText'
import { useProjectImage, loadCardFonts, assetsVersion } from '../../composables/useProjectAssets'
import { gameProjectName, gameProjectPermission } from '../../composables/useGameProject'
import { usePersistedRef } from '../../composables/usePersistedRef'

// Live preview of a feature as the game draws it (FCM_2 FeatureIconography + FeatureText,
// card layouts from the scenes). feature_tactic → tactic card, feature_tactic_slot → slot
// plaque, feature_player → skill zone of the player card.
const ZOOMS = [1, 2, 3]
const CONTEXT_BY_CLASS = {
  feature_tactic: 'tactic',
  feature_tactic_slot: 'slot',
  feature_player: 'player'
}

const props = defineProps({
  itemClass: { type: String, required: true },
  customData: { type: String, default: '' },
  name: { type: String, default: '' },
  description: { type: String, default: '' }
})

const zoom = usePersistedRef('preview.zoom', 2, v => ZOOMS.includes(v))
const slotNumber = ref(1)
const context = computed(() => CONTEXT_BY_CLASS[props.itemClass] || 'tactic')
const projectReady = computed(() => !!gameProjectName.value && gameProjectPermission.value)

const parsed = computed(() => {
  const text = (props.customData || '').trim()
  if (!text) return { ok: true, data: {} }
  try {
    return { ok: true, data: JSON.parse(text) }
  } catch {
    return { ok: false, data: null }
  }
})

const manual = computed(() => parsed.value.ok && splitFeatureData(parsed.value.data).icons.length > 0)
const rows = computed(() =>
  parsed.value.ok ? featureRows(parsed.value.data, context.value === 'player') : []
)
// Tactic card and plaque: a feature the builder can't read — its name as a text row
const shownRows = computed(() =>
  rows.value.length > 0 ? rows.value : [[props.name || '—']]
)
const sentences = computed(() =>
  parsed.value.ok ? featureSentences(parsed.value.data, context.value === 'slot') : []
)

const sourceLabel = computed(() => {
  if (!parsed.value.ok) return 'Custom Data — невалидный JSON'
  if (manual.value) return 'Значки: ручные (icons)'
  if (rows.value.length > 0) return 'Значки: собраны из эффектов'
  return context.value === 'player'
    ? 'Значки не собираются — на карте описание'
    : 'Значки не собираются — на карте название'
})
const sourceClass = computed(() => ({
  bad: !parsed.value.ok || rows.value.length === 0,
  manual: manual.value
}))

// Papers and plaque parts from the project
const tacticPaper = useProjectImage(() => (context.value === 'tactic' ? 'images/tactic/card/base.png' : ''))
const playerPaper = useProjectImage(() => (context.value === 'player' ? 'images/player/PlayerCard.png' : ''))
const plaqueRows = computed(() => Math.min(2, Math.max(1, shownRows.value.length)))
const plaquePaper = useProjectImage(() =>
  context.value === 'slot' ? `images/tactic/plaque/plaque${plaqueRows.value}_notches.png` : ''
)
const slotNumberImg = useProjectImage(() =>
  context.value === 'slot' ? `images/tactic/plaque/small/slot_${slotNumber.value}.png` : ''
)
const separatorImg = useProjectImage(() => (context.value === 'slot' ? 'images/tactic/plaque/separator.png' : ''))
const plaqueHeight = computed(() => 33 * shownRows.value.length)
// The ×4 plaque paper stands at a quarter, shifted (−13, −18) like Body/BgHolder/Bg
const plaquePaperStyle = computed(() => ({
  width: (plaquePaper.value?.width || 0) / 4 + 'px',
  height: (plaquePaper.value?.height || 0) / 4 + 'px'
}))

// Player skill: measure the widest row at 1.0
const measure = ref(null)
const widest = ref(0)
let observer = null
function remeasure() {
  if (!measure.value) return
  widest.value = Math.max(0, ...[...measure.value.children].map(el => el.scrollWidth))
}
const playerScale = computed(() => (widest.value > 180 ? 0.8 : 1))

// Tactic card: does the field (74 px) hold the rows?
const tacticField = ref(null)
const tacticOverflow = ref(false)
function checkTactic() {
  const el = tacticField.value
  tacticOverflow.value = !!el && el.scrollHeight > el.clientHeight + 1
}

function measureAll() {
  nextTick(() => {
    remeasure()
    checkTactic()
  })
}

onMounted(() => {
  loadCardFonts().then(measureAll)
  observer = new ResizeObserver(measureAll)
  watch([measure, tacticField], ([m, t]) => {
    observer.disconnect()
    if (m) [...m.children].forEach(c => observer.observe(c))
    if (m) observer.observe(m)
    if (t) observer.observe(t)
    measureAll()
  }, { immediate: true })
})
onUnmounted(() => observer?.disconnect())
watch([rows, assetsVersion], () => nextTick(() => {
  if (measure.value && observer) [...measure.value.children].forEach(c => observer.observe(c))
  measureAll()
}))
watch(projectReady, ready => ready && loadCardFonts().then(measureAll))

const notes = computed(() => {
  const list = []
  if (context.value === 'player' && playerScale.value !== 1) {
    list.push({ severity: 'info', message: `Самая широкая строка ${widest.value} px > 180 — все строки в 0.8` })
  }
  if (context.value === 'player' && widest.value * 0.8 > 180) {
    list.push({ severity: 'warning', message: 'Даже в 0.8 строка шире зоны навыка (180 px)' })
  }
  if (context.value === 'tactic' && tacticOverflow.value) {
    list.push({ severity: 'warning', message: 'Строки не влезают в поле карты (74 px по высоте)' })
  }
  if (context.value === 'slot' && shownRows.value.length > 2) {
    list.push({ severity: 'warning', message: 'У плашки подложки есть только на 1–2 строки' })
  }
  return list
})
</script>

<style scoped>
.fp {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #f8fafc;
  padding: 10px;
}

.fp-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.fp-source {
  font-size: 12px;
  color: #15803d;
}

.fp-source.manual {
  color: #7c3aed;
}

.fp-source.bad {
  color: #b45309;
}

.fp-opt {
  font-size: 12px;
  color: #475569;
}

.fp-zoom {
  margin-left: auto;
  display: inline-flex;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  overflow: hidden;
}

.fp-zoom button {
  padding: 2px 8px;
  border: none;
  background: white;
  font-size: 11px;
  cursor: pointer;
}

.fp-zoom button + button {
  border-left: 1px solid #cbd5e1;
}

.fp-zoom button.active {
  background: #2563eb;
  color: white;
}

.fp-hint {
  font-size: 12px;
  color: #b45309;
  margin-bottom: 8px;
}

.fp-stage {
  overflow: auto;
  padding: 4px;
}

.card {
  position: relative;
  flex: none;
}

.card-paper {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.tactic-card {
  width: 288px;
  height: 172px;
  background: #efe6d2;
}

.tactic-field {
  position: absolute;
  left: 12px;
  top: 36px;
  width: 264px;
  height: 74px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
  overflow: hidden;
  outline: 1px dashed rgba(37, 99, 235, 0.25);
}

.player-card {
  width: 208px;
  height: 288px;
  background: #efe6d2;
}

.skill-zone {
  position: absolute;
  left: 14px;
  top: 209px;
  width: 180px;
  height: 28px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  outline: 1px dashed rgba(37, 99, 235, 0.25);
}

.measure {
  position: absolute;
  left: -9999px;
  top: 0;
  visibility: hidden;
}

.measure > * {
  width: max-content;
}

.plaque {
  position: relative;
  width: 288px;
  margin: 18px 13px 0;
  background: transparent;
}

.plaque-paper {
  position: absolute;
  left: -13px;
  top: -18px;
}

.plaque-content {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 6px 7px 7px;
  min-height: inherit;
}

.plaque-num {
  width: 15px;
  height: 20px;
}

.plaque-sep {
  width: 4px;
  height: 19px;
}

.plaque-rows {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.plaque-rows > * {
  justify-content: flex-start;
}

.fp-notes {
  margin: 8px 0 0;
  padding-left: 18px;
  font-size: 12px;
}

.fp-notes .warning {
  color: #b45309;
}

.fp-notes .info {
  color: #64748b;
}

.fp-phrase {
  margin-top: 8px;
  font-size: 13px;
  color: #1e293b;
}

.fp-phrase p {
  margin: 2px 0;
}

.fp-caption {
  display: block;
  font-size: 11px;
  color: #94a3b8;
  margin-bottom: 2px;
}

.fp-muted {
  color: #b45309;
}
</style>
