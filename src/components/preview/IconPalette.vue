<template>
  <div class="pal">
    <div class="pal-tools">
      <button type="button" class="pal-btn" title="Жирный: обернуть выделение в [b]…[/b]" @click="wrapBold"><b>Ж</b></button>
      <button type="button" class="pal-btn" title="Число жирным: {1} (выделенное число оборачивается в скобки)" @click="insertNumber">{1}</button>
      <span class="pal-sep"></span>
      <button
        v-for="g in groups"
        :key="g.kind"
        type="button"
        class="pal-tab"
        :class="{ active: activeKind === g.kind }"
        @click="activeKind = activeKind === g.kind ? '' : g.kind"
      >{{ g.label }}</button>
      <span v-if="groups.length === 0" class="pal-empty">
        {{ loading ? 'Загрузка значков…' : 'Нет значков: подключите папку проекта игры (📂 вверху)' }}
      </span>
    </div>
    <div v-if="activeGroup" class="pal-glyphs">
      <button
        v-for="code in activeGroup.codes"
        :key="code"
        type="button"
        class="pal-glyph"
        @mousedown.prevent
        @click="insert(`{${code}}`)"
      >
        <InfographicGlyph :code="code" :scale="0.75" />
        <span class="pal-tip">
          <span v-if="glyphName(code)" class="pal-tip-name">{{ glyphName(code) }}</span>
          <code>{{ '{' + code + '}' }}</code>
        </span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import InfographicGlyph from './InfographicGlyph.vue'
import { glyphName } from '../../utils/glyphNames'
import { listProjectDir } from '../../composables/useGameProject'
import { assetsVersion } from '../../composables/useProjectAssets'
import { usePersistedRef } from '../../composables/usePersistedRef'

// Glyph palette for a card text field: every picture in <project>/images/infographic,
// grouped by its folder (the code's kind). A click puts {kind:name} at the cursor of the
// target textarea; the text stays in the format the game reads (see cardRichText.js).
const KIND_LABELS = {
  tag: 'Метки', pos: 'Позиции', who: 'Кто', stat: 'Параметры', op: 'Знаки',
  style: 'Стили', slot: 'Слоты', src: 'Источники', time: 'Время'
}

const props = defineProps({
  // The <textarea> element to insert into
  target: { type: Object, default: null },
  modelValue: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue'])

const groups = ref([])
const loading = ref(false)
const activeKind = usePersistedRef('palette.kind', 'op')
const activeGroup = computed(() => groups.value.find(g => g.kind === activeKind.value) || null)

watch(assetsVersion, async () => {
  loading.value = true
  const root = await listProjectDir('images/infographic')
  const out = []
  for (const kind of root?.dirs || []) {
    const list = await listProjectDir(`images/infographic/${kind}`)
    const codes = (list?.files || [])
      .filter(f => f.toLowerCase().endsWith('.png'))
      .map(f => `${kind}:${f.slice(0, -4)}`)
    if (codes.length > 0) out.push({ kind, label: KIND_LABELS[kind] || kind, codes })
  }
  groups.value = out
  loading.value = false
}, { immediate: true })

// Replace the selection of the target with text (or wrap it), keep the cursor after it
function replaceSelection(make) {
  const el = props.target
  const value = props.modelValue || ''
  const start = el ? el.selectionStart : value.length
  const end = el ? el.selectionEnd : value.length
  const { text, select } = make(value.slice(start, end))
  emit('update:modelValue', value.slice(0, start) + text + value.slice(end))
  nextTick(() => {
    if (!el) return
    el.focus()
    const [a, b] = select || [text.length, text.length]
    el.setSelectionRange(start + a, start + b)
  })
}

function insert(text) {
  replaceSelection(() => ({ text }))
}

function wrapBold() {
  replaceSelection(sel => sel
    ? { text: `[b]${sel}[/b]` }
    : { text: '[b][/b]', select: [3, 3] })
}

function insertNumber() {
  replaceSelection(sel => sel
    ? { text: `{${sel}}` }
    : { text: '{1}', select: [1, 2] })
}
</script>

<style scoped>
.pal {
  border: 1px solid #cbd5e1;
  border-bottom: none;
  border-radius: 6px 6px 0 0;
  background: #f8fafc;
  padding: 4px 6px;
}

.pal-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.pal-btn,
.pal-tab {
  padding: 2px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  background: white;
  font-size: 11px;
  color: #334155;
  cursor: pointer;
}

.pal-btn:hover,
.pal-tab:hover {
  background: #eef2f7;
}

.pal-tab.active {
  background: #2563eb;
  border-color: #2563eb;
  color: white;
}

.pal-sep {
  width: 1px;
  height: 16px;
  background: #cbd5e1;
  margin: 0 2px;
}

.pal-empty {
  font-size: 11px;
  color: #94a3b8;
}

.pal-glyphs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 5px;
  padding-top: 5px;
  border-top: 1px dashed #e2e8f0;
}

.pal-glyph {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 30px;
  height: 30px;
  padding: 2px 4px;
  border: 1px solid #e2e8f0;
  border-radius: 4px;
  background: #f5efe2;
  cursor: pointer;
}

/* Instant tooltip (no native-title delay) */
.pal-glyph {
  position: relative;
}

.pal-tip {
  display: none;
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 60;
  padding: 4px 8px;
  border-radius: 5px;
  background: #0f172a;
  color: #f1f5f9;
  font-size: 11px;
  line-height: 1.3;
  white-space: nowrap;
  text-align: center;
  pointer-events: none;
  box-shadow: 0 3px 10px rgba(15, 23, 42, 0.25);
}

.pal-tip::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  margin-left: -4px;
  border: 4px solid transparent;
  border-top-color: #0f172a;
}

.pal-tip-name {
  display: block;
  font-weight: 600;
}

.pal-tip code {
  color: #93c5fd;
  font-size: 10px;
}

.pal-glyph:hover .pal-tip {
  display: block;
}

.pal-glyph:hover {
  border-color: #2563eb;
  background: #eef4ff;
}
</style>
