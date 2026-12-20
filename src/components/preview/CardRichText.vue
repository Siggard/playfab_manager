<template>
  <div class="crt" :style="style">
    <template v-for="(seg, i) in segments" :key="i">
      <b v-if="seg.type === 'text' && seg.bold">{{ seg.text }}</b>
      <template v-else-if="seg.type === 'text'">{{ seg.text }}</template>
      <br v-else-if="seg.type === 'br'" />
      <span v-else-if="seg.type === 'codes'" class="crt-codes">
        <template v-for="(code, j) in seg.items" :key="j">
          <span v-if="isGlyph(code)" class="crt-glyph">
            <InfographicGlyph :code="code" :scale="glyphScale" />
          </span>
          <b v-else>{{ code }}</b>
        </template>
      </span>
      <CardTextImage v-else-if="seg.type === 'img'" :seg="seg" />
    </template>
  </div>
</template>

<script setup>
import { computed, defineComponent, h } from 'vue'
import InfographicGlyph from './InfographicGlyph.vue'
import { isGlyph } from '../../utils/featureIconography'
import { parseCardText, groupCodes } from '../../utils/cardRichText'
import { useProjectImage, CARD_FONT } from '../../composables/useProjectAssets'

// Card text as RichTextLabel shows it: BBCode [b] / [img] plus inline {codes}.
// Inline pictures: card-size iconography × glyphScale (0.5 in the game's CardRichText.gd).
const props = defineProps({
  text: { type: String, default: '' },
  fontSize: { type: Number, default: 12 },
  color: { type: String, default: '#594539' },
  lineHeight: { type: Number, default: 1.15 },
  align: { type: String, default: 'left' },
  glyphScale: { type: Number, default: 0.5 }
})

const segments = computed(() => groupCodes(parseCardText(props.text)))
const style = computed(() => ({
  fontFamily: CARD_FONT,
  fontSize: props.fontSize + 'px',
  color: props.color,
  lineHeight: props.lineHeight,
  textAlign: props.align
}))

// [img=N] — width N, height by aspect; [img=WxH]; [img] — natural size
const CardTextImage = defineComponent({
  props: { seg: Object },
  setup(p) {
    const asset = useProjectImage(() => p.seg.path)
    return () => {
      if (!asset.value) {
        return h('span', { class: 'crt-missing', title: `Нет картинки ${p.seg.path}` }, '▢')
      }
      const { width, height } = asset.value
      const w = p.seg.width ?? width
      const hh = p.seg.height ?? (p.seg.width ? Math.round(width ? p.seg.width * height / width : p.seg.width) : height)
      return h('img', { src: asset.value.url, class: 'crt-img', style: { width: w + 'px', height: hh + 'px' } })
    }
  }
})
</script>

<style scoped>
.crt {
  word-break: normal;
  overflow-wrap: anywhere;
}

.crt b {
  font-weight: 700;
}

/* Back-to-back codes never break apart (the game joins them with U+2060) */
.crt-codes {
  white-space: nowrap;
}

/* 1 px gap each side between a number and a picture, as in CardRichText.gd */
.crt-glyph {
  display: inline-flex;
  vertical-align: middle;
  margin: 0 1px;
}

.crt :deep(.crt-img) {
  display: inline-block;
  vertical-align: middle;
}

.crt :deep(.crt-missing) {
  color: #c0392b;
}
</style>
