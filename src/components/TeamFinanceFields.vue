<template>
  <div class="team-finance-fields">
    <div v-if="!data" class="tff-warn">
      Custom Data команды — невалидный JSON. Исправьте его, и поля появятся снова.
    </div>

    <div v-else class="tff-grid">
      <span class="tff-label">Лимит овердрафта<span class="tff-help" tabindex="0" aria-label="Подсказка">?<span class="tff-tip">{{ HELP.limit }}</span></span></span>
      <div class="tff-inline">
        <input
          type="number"
          min="1"
          class="tff-num"
          :value="data.overdraft_limit ?? ''"
          :placeholder="String(DEFAULT_OVERDRAFT_LIMIT)"
          @change="setPositiveInt('overdraft_limit', $event.target.value)"
        />
        <span class="tff-note">$ — баланс ниже −{{ shown(data.overdraft_limit) }} = пробой лимита</span>
      </div>

      <span class="tff-label">Заём директоров<span class="tff-help up" tabindex="0" aria-label="Подсказка">?<span class="tff-tip">{{ HELP.loan }}</span></span></span>
      <div class="tff-inline">
        <input
          type="number"
          min="1"
          class="tff-num"
          :value="data.board_loan ?? ''"
          :placeholder="String(DEFAULT_BOARD_LOAN)"
          @change="setPositiveInt('board_loan', $event.target.value)"
        />
        <span class="tff-note">$ на баланс — и при добровольном займе, и при принудительном</span>
      </div>
    </div>

    <ul v-if="issues.length > 0" class="tff-issues">
      <li v-for="(issue, i) in issues" :key="i" :class="issue.severity">
        {{ issue.message }}
      </li>
    </ul>
  </div>
</template>

<script setup>
import { computed } from 'vue'

// Club finance keys of a team item (FCM_2 docs/design/loans-spec.md §2). The game does not
// read them yet (loan spec stages 1–2); 40 / 40 is the agreed default for every club.
const DEFAULT_OVERDRAFT_LIMIT = 40
const DEFAULT_BOARD_LOAN = 40

const props = defineProps({
  modelValue: String // team CustomData as JSON text
})

const emit = defineEmits(['update:modelValue'])

const HELP = {
  limit: `overdraft_limit — насколько клуб может уйти в минус. Баланс −L и выше — «выше лимита», клуб живёт в овердрафте и платит по нему проценты. Баланс ниже −L — пробой лимита: вмешивается совет директоров. Карточки и события в будущем могут сдвигать лимит.\n\nПример: лимит 40 → баланс −40 ещё допустим, −41 — пробой.`,
  loan: `board_loan — сколько совет директоров вносит на баланс клуба. Сумма одна на оба займа: добровольный (клуб просит сам) и принудительный (при пробое лимита). Эффекты, сдвигающие лимит, сумму займа не меняют. Чтобы принудительный заём выводил клуб из минуса, ставьте её больше лимита.\n\nПример: лимит 40, заём 60 → принудительный заём при балансе −45: совет вносит 60, баланс становится +15.`
}

const data = computed(() => {
  const text = (props.modelValue || '').trim()
  if (!text) return {}
  try {
    const parsed = JSON.parse(text)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
})

function toInt(value) {
  if (typeof value === 'number') return Number.isInteger(value) ? value : NaN
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return parseInt(value, 10)
  return NaN
}

function shown(value) {
  const n = toInt(value)
  return Number.isInteger(n) ? n : 'L'
}

const issues = computed(() => {
  const d = data.value
  if (!d) return []
  const list = []
  const fields = [
    ['overdraft_limit', DEFAULT_OVERDRAFT_LIMIT],
    ['board_loan', DEFAULT_BOARD_LOAN]
  ]
  for (const [key, def] of fields) {
    if (d[key] === undefined) {
      list.push({ severity: 'warning', message: `Нет ${key} — впишите явно (по умолчанию ${def})` })
      continue
    }
    const n = toInt(d[key])
    if (!Number.isInteger(n) || n <= 0) {
      list.push({ severity: 'error', message: `${key}: нужно целое число > 0` })
    } else if (typeof d[key] === 'string') {
      list.push({ severity: 'warning', message: `${key} записан строкой — нужно числом` })
    }
  }
  const limit = toInt(d.overdraft_limit)
  const loan = toInt(d.board_loan)
  if (limit > 0 && loan > 0 && loan <= limit) {
    list.push({
      severity: 'note',
      message: `Заём ${loan} не больше лимита ${limit}: принудительный заём при пробое не выведет клуб из минуса`
    })
  }
  return list
})

// Edit a copy and write it back as formatted JSON; unknown keys survive untouched
function setPositiveInt(key, value) {
  if (!data.value) return
  const n = parseInt(value, 10)
  if (Number.isNaN(n) || n <= 0) return
  const next = JSON.parse(JSON.stringify(data.value))
  next[key] = n
  emit('update:modelValue', JSON.stringify(next, null, 2))
}
</script>

<style scoped>
.team-finance-fields {
  background: #fefce8;
  border: 1px solid #fde68a;
  border-radius: 8px;
  padding: 12px;
}

.tff-warn {
  font-size: 13px;
  color: #b91c1c;
}

.tff-grid {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  gap: 8px 12px;
  align-items: center;
}

.tff-label {
  font-size: 13px;
  color: #475569;
}

.tff-inline {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.tff-num {
  width: 72px;
  padding: 6px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 13px;
  background: white;
}

.tff-note {
  font-size: 12px;
  color: #64748b;
}

.tff-help {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  margin-left: 5px;
  border-radius: 50%;
  background: #fef3c7;
  color: #92400e;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  vertical-align: 1px;
  cursor: help;
}

.tff-tip {
  display: none;
  position: absolute;
  left: -6px;
  top: calc(100% + 6px);
  z-index: 50;
  width: 320px;
  padding: 8px 10px;
  border-radius: 6px;
  background: #0f172a;
  color: #f1f5f9;
  font-size: 12px;
  font-weight: 400;
  line-height: 1.45;
  white-space: pre-line;
  text-align: left;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.25);
  pointer-events: none;
}

.tff-help.up .tff-tip {
  top: auto;
  bottom: calc(100% + 6px);
}

.tff-help:hover .tff-tip,
.tff-help:focus .tff-tip {
  display: block;
}

.tff-issues {
  margin: 10px 0 0;
  padding-left: 18px;
  font-size: 12px;
}

.tff-issues li.error {
  color: #b91c1c;
}

.tff-issues li.warning {
  color: #b45309;
}

.tff-issues li.note {
  color: #64748b;
}
</style>
