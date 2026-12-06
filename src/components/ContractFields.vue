<template>
  <div class="contract-fields">
    <div v-if="!data" class="cf-warn">
      Custom Data контракта — невалидный JSON. Исправьте его, и поля появятся снова.
    </div>

    <div v-else class="cf-grid">
      <span class="cf-label">Игрок<span class="cf-help" tabindex="0" aria-label="Подсказка">?<span class="cf-tip">{{ HELP.player }}</span></span></span>
      <div class="cf-inline">
        <template v-if="lockPlayer">
          <span class="cf-fixed">{{ playerLabel }}</span>
        </template>
        <select v-else :value="data.player_id || ''" @change="setPlayer($event.target.value)">
          <option value="">— выберите игрока —</option>
          <option
            v-if="data.player_id && !players.some(p => p.ItemId === data.player_id)"
            :value="data.player_id"
          >
            {{ data.player_id }} (не найден)
          </option>
          <option v-for="p in players" :key="p.ItemId" :value="p.ItemId">
            {{ p.DisplayName || p.ItemId }} — {{ p.ItemId }}{{ clubTag(p) }}
          </option>
        </select>
      </div>

      <span class="cf-label">Клуб<span class="cf-help" tabindex="0" aria-label="Подсказка">?<span class="cf-tip">{{ HELP.club }}</span></span></span>
      <div class="cf-inline">
        <select :value="data.club_id || ''" @change="set('club_id', $event.target.value)">
          <option value="">— выберите клуб —</option>
          <option
            v-if="data.club_id && !clubs.some(c => c.ItemId === data.club_id)"
            :value="data.club_id"
          >
            {{ data.club_id }} (не найден)
          </option>
          <option v-for="c in clubs" :key="c.ItemId" :value="c.ItemId">
            {{ c.DisplayName || c.ItemId }} — {{ c.ItemId }}
          </option>
        </select>
        <button
          v-if="bundleClub && bundleClub.ItemId !== data.club_id"
          type="button"
          class="cf-btn"
          :title="`Игрок лежит в бандле ${bundleClub.ItemId}`"
          @click="set('club_id', bundleClub.ItemId)"
        >
          Из бандла: {{ bundleClub.DisplayName || bundleClub.ItemId }}
        </button>
      </div>

      <span class="cf-label">Ставка за период<span class="cf-help" tabindex="0" aria-label="Подсказка">?<span class="cf-tip">{{ HELP.wage }}</span></span></span>
      <div class="cf-inline">
        <input
          type="number"
          min="1"
          class="cf-num"
          :value="data.wage ?? ''"
          @change="setInt('wage', $event.target.value)"
        />
        <span class="cf-note">$ за {{ PAY_PERIOD_WEEKS }} недели</span>
        <button
          v-if="playerPower > 0 && playerPower !== toInt(data.wage)"
          type="button"
          class="cf-btn"
          title="Стартовая ставка равна каталожной силе игрока"
          @click="set('wage', playerPower)"
        >
          По силе: {{ playerPower }}
        </button>
      </div>

      <span class="cf-label">Срок<span class="cf-help" tabindex="0" aria-label="Подсказка">?<span class="cf-tip">{{ HELP.length }}</span></span></span>
      <div class="cf-inline">
        <input
          type="number"
          min="1"
          class="cf-num"
          :value="data.length_periods ?? ''"
          @change="setLength($event.target.value)"
        />
        <span class="cf-note">периодов{{ weeksNote(data.length_periods) }}</span>
      </div>

      <span class="cf-label"></span>
      <div class="cf-inline cf-presets">
        <button
          v-for="n in TERM_PRESETS"
          :key="n"
          type="button"
          class="cf-chip"
          :class="{ active: toInt(data.length_periods) === n }"
          :title="`${n} периодов = ${n * PAY_PERIOD_WEEKS} недель`"
          @click="setLength(n)"
        >
          {{ n }}
        </button>
        <span class="cf-note">пресеты срока</span>
      </div>

      <span class="cf-label">Осталось<span class="cf-help" tabindex="0" aria-label="Подсказка">?<span class="cf-tip">{{ HELP.left }}</span></span></span>
      <div class="cf-inline">
        <input
          type="number"
          min="1"
          :max="toInt(data.length_periods) || undefined"
          class="cf-num"
          :value="data.periods_left ?? ''"
          @change="setInt('periods_left', $event.target.value)"
        />
        <span class="cf-note">выплат из {{ data.length_periods ?? '?' }} на старте</span>
      </div>

      <span class="cf-label">Подъёмные<span class="cf-help" tabindex="0" aria-label="Подсказка">?<span class="cf-tip">{{ HELP.bonusTotal }}</span></span></span>
      <div class="cf-inline">
        <input
          type="number"
          min="0"
          class="cf-num"
          :value="data.bonus_total ?? ''"
          :placeholder="String(suggestedBonus)"
          @change="setBonusTotal($event.target.value)"
        />
        <span class="cf-note" :title="`Выплачиваются по ${SIGNING_BONUS_PER_PERIOD} $ за период; если контракт короче — остаток в последнюю выплату`">$ за весь контракт</span>
        <button
          v-if="toInt(data.bonus_total) !== suggestedBonus"
          type="button"
          class="cf-btn"
          :title="`Правило: ставка, если она ≥ ${SIGNING_BONUS_MIN_POWER}, иначе 0`"
          @click="setBonusTotal(suggestedBonus)"
        >
          По ставке: {{ suggestedBonus }}
        </button>
      </div>

      <span class="cf-label">Выплачено<span class="cf-help up" tabindex="0" aria-label="Подсказка">?<span class="cf-tip">{{ HELP.bonusPaid }}</span></span></span>
      <div class="cf-inline">
        <input
          type="number"
          min="0"
          :max="toInt(data.bonus_total) || 0"
          class="cf-num"
          :value="data.bonus_paid ?? ''"
          @change="setInt('bonus_paid', $event.target.value)"
        />
        <span class="cf-note">из {{ data.bonus_total ?? '?' }}{{ bonusLeftNote }}</span>
      </div>

      <span class="cf-label">Подписан<span class="cf-help up" tabindex="0" aria-label="Подсказка">?<span class="cf-tip">{{ HELP.signed }}</span></span></span>
      <div class="cf-inline">
        <span class="cf-note">до начала партии (неделя 0)</span>
      </div>
    </div>

    <ul v-if="issues.length > 0" class="cf-issues">
      <li v-for="(issue, i) in issues" :key="i" :class="issue.severity">
        {{ issue.message }}
      </li>
    </ul>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { usePlayFabData } from '../composables/usePlayFabData'
import {
  CONTRACT_CLASS,
  PAY_PERIOD_WEEKS,
  SIGNING_BONUS_MIN_POWER,
  SIGNING_BONUS_PER_PERIOD,
  contractIssues,
  defaultBonusTotal,
  findClubOfPlayer,
  parseData,
  toInt
} from '../utils/contracts'

const props = defineProps({
  modelValue: String,   // contract CustomData as JSON text
  itemId: String,       // contract ItemId (for mutual-link checks)
  lockPlayer: Boolean   // true inside the player modal: the player cannot change
})

const emit = defineEmits(['update:modelValue'])

const { state } = usePlayFabData()

const TERM_PRESETS = [3, 6, 13, 26]

const W = PAY_PERIOD_WEEKS
// Field hints (hover/focus the "?" next to a label); each ends with an example
const HELP = {
  player: 'player_id — чей это контракт. Связь взаимная: у игрока в ответ должен стоять contract_id этой записи, иначе игра не примет каталог.\n\nПример: contract_17 → player_id = player_17, а у player_17 contract_id = contract_17.',
  club: 'club_id — клуб-владелец контракта. Должен совпадать с клубом, в бандле которого лежит игрок.\n\nПример: игрок лежит в бандле club_2 → club_id = club_2.',
  wage: `wage — зарплата игрока за один расчётный период (${W} недели). Платится на каждой выплате, пока контракт действует, и входит в ФОТ клуба. После подписания не меняется. У стартового контракта по правилу равна силе игрока.\n\nПример: сила 5 → ставка 5: клуб платит игроку 5 $ раз в ${W} недели.`,
  length: `length_periods — полный срок контракта в периодах по ${W} недели. Сам не тикает, нужен для показа «контракт на N периодов».\n\nПример: 13 периодов = ${13 * W} недели.`,
  left: `periods_left — сколько выплат осталось на старте партии (не больше срока). После каждой выплаты уменьшается на 1; на нуле контракт истекает, и игрок уходит на рынок свободных агентов. Меньше срока — контракт «уже частично отработан».\n\nПример: срок 13, осталось 13 — свежий контракт; осталось 4 — истечёт через 4 выплаты (≈ ${4 * W} недель).`,
  bonusTotal: `bonus_total — подъёмные: сумма, обещанная игроку за подпись, на весь контракт (от срока не зависит). Платится поверх зарплаты по ${SIGNING_BONUS_PER_PERIOD} $ за выплату, остаток — в последнюю выплату; при досрочном уходе (продажа, расторжение) весь остаток — сразу. По правилу равна ставке, если она ≥ ${SIGNING_BONUS_MIN_POWER}, иначе 0.\n\nПример: ставка 5 → подъёмные 5; ставка 2 → 0.`,
  bonusPaid: `bonus_paid — сколько подъёмных уже выплачено до старта партии. Равно сумме — «давний» контракт, клуб ничего не должен. Меньше — клуб ещё должен разницу, она пойдёт в ведомость.\n\nПример: подъёмные 5, выплачено 3 → клуб должен 2: по ${SIGNING_BONUS_PER_PERIOD} $ на ближайших выплатах.`,
  signed: 'signed_week — неделя партии, когда подписан контракт; видна на карточке («Подписан: неделя N»). Стартовый контракт всегда подписан до начала партии, поэтому здесь 0 и поле не редактируется — игра значение из каталога всё равно игнорирует.\n\nПример: стартовый контракт → «Подписан до начала партии»; агент, нанятый на 9-й неделе, → «Подписан: неделя 9».'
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

const collator = new Intl.Collator(undefined, { numeric: true })
const byId = (a, b) => collator.compare(a.ItemId, b.ItemId)

const players = computed(() => state.entities.filter(e => e.ItemClass === 'player').sort(byId))
const clubs = computed(() => state.entities.filter(e => e.ItemClass === 'club').sort(byId))

const player = computed(() =>
  players.value.find(p => p.ItemId === data.value?.player_id) || null
)
const playerLabel = computed(() =>
  player.value
    ? `${player.value.DisplayName || player.value.ItemId} — ${player.value.ItemId}`
    : (data.value?.player_id || '—')
)
const playerPower = computed(() => {
  const n = toInt(parseData(player.value).power)
  return Number.isInteger(n) ? n : 0
})
// Rule default for the bonus sum; a hand-set value is never overwritten, only offered
const suggestedBonus = computed(() => defaultBonusTotal(data.value?.wage))
const bonusLeftNote = computed(() => {
  const total = toInt(data.value?.bonus_total)
  const paid = toInt(data.value?.bonus_paid)
  if (!Number.isInteger(total) || !Number.isInteger(paid)) return ''
  const left = total - paid
  return left > 0 ? `, ещё должны ${left}` : ' — выплачено целиком'
})

const bundleClub = computed(() =>
  data.value?.player_id ? findClubOfPlayer(data.value.player_id, state.entities) : null
)

function clubTag(p) {
  const club = findClubOfPlayer(p.ItemId, state.entities)
  return club ? ` (${club.DisplayName || club.ItemId})` : ''
}

const issues = computed(() =>
  data.value
    ? contractIssues(
        { ItemId: props.itemId, ItemClass: CONTRACT_CLASS, CustomData: JSON.stringify(data.value) },
        state.entities
      )
    : []
)

function weeksNote(periods) {
  const n = toInt(periods)
  return Number.isInteger(n) && n > 0 ? ` = ${n * PAY_PERIOD_WEEKS} недель` : ''
}

// Edit a copy and write it back as formatted JSON; unknown keys survive untouched
function update(mutate) {
  if (!data.value) return
  const next = JSON.parse(JSON.stringify(data.value))
  mutate(next)
  emit('update:modelValue', JSON.stringify(next, null, 2))
}

function set(key, value) {
  update(obj => { obj[key] = value })
}

function setInt(key, value) {
  const n = parseInt(value, 10)
  update(obj => { obj[key] = Number.isNaN(n) ? 0 : n })
}

// Changing the sum keeps "paid" in step unless part of it is still owed
function setBonusTotal(value) {
  const n = parseInt(value, 10)
  if (Number.isNaN(n) || n < 0) return
  update(obj => {
    const oldTotal = toInt(obj.bonus_total)
    const paid = toInt(obj.bonus_paid)
    obj.bonus_total = n
    if (!Number.isInteger(paid) || paid === oldTotal || paid > n) obj.bonus_paid = n
  })
}

// Changing the term keeps "left" in step unless it was deliberately shortened
function setLength(value) {
  const n = parseInt(value, 10)
  if (Number.isNaN(n)) return
  update(obj => {
    const oldLength = toInt(obj.length_periods)
    const left = toInt(obj.periods_left)
    obj.length_periods = n
    if (!Number.isInteger(left) || left === oldLength || left > n) obj.periods_left = n
  })
}

function setPlayer(playerId) {
  update(obj => {
    obj.player_id = playerId
    const club = playerId ? findClubOfPlayer(playerId, state.entities) : null
    if (club) obj.club_id = club.ItemId
  })
}
</script>

<style scoped>
.contract-fields {
  background: #f0fdfa;
  border: 1px solid #99f6e4;
  border-radius: 8px;
  padding: 12px;
}

.cf-warn {
  font-size: 13px;
  color: #b91c1c;
}

.cf-grid {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr);
  gap: 8px 12px;
  align-items: center;
}

.cf-label {
  font-size: 13px;
  color: #475569;
}

.cf-help {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  margin-left: 5px;
  border-radius: 50%;
  background: #ccfbf1;
  color: #0f766e;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  vertical-align: 1px;
  cursor: help;
}

.cf-tip {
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

.cf-help.up .cf-tip {
  top: auto;
  bottom: calc(100% + 6px);
}

.cf-help:hover .cf-tip,
.cf-help:focus .cf-tip {
  display: block;
}

.cf-inline {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.cf-fixed {
  font-size: 13px;
  color: #0f172a;
  font-weight: 500;
}

.contract-fields select,
.contract-fields input[type="number"] {
  padding: 6px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 13px;
  background: white;
}

.cf-inline select {
  flex: 1 1 180px;
  min-width: 0;
}

.cf-num {
  width: 72px;
}

.cf-note {
  font-size: 12px;
  color: #64748b;
}

.cf-btn,
.cf-chip {
  padding: 4px 8px;
  border: 1px solid #5eead4;
  border-radius: 6px;
  background: white;
  color: #0f766e;
  font-size: 12px;
  cursor: pointer;
}

.cf-btn:hover,
.cf-chip:hover {
  background: #ccfbf1;
}

.cf-chip {
  padding: 3px 7px;
  min-width: 28px;
}

.cf-presets {
  margin-top: -4px;
}

.cf-chip.active {
  background: #0d9488;
  border-color: #0d9488;
  color: white;
}

.cf-issues {
  margin: 10px 0 0;
  padding-left: 18px;
  font-size: 12px;
}

.cf-issues li.error {
  color: #b91c1c;
}

.cf-issues li.warning {
  color: #b45309;
}
</style>
