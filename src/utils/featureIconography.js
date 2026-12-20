// Feature iconography: the rows of glyph codes a card draws instead of text.
//
// Port of FCM_2 scripts/shared/power/FeatureIconography.gd — keep the two in step: the
// editor preview must show exactly what the game builds. A row is an array of codes; a
// code with a colon is a picture («tag:aggressive», «op:then»), without one it is text
// (numbers: «1», «=1»). Pictures live in <project>/images/infographic/<kind>/<name>.png.
//
// Rows come from the hand-made iconography of the catalog (CustomData.icons), otherwise
// they are built from the effects: one effect — one row. An effect the builder can't read
// gives no rows at all (the card then shows the feature's description).

const THEN = 'op:then'
const PER = 'op:per'
const SELF = 'who:self'
const ADJACENT = 'who:adjacent'
const AHEAD = 'slot:ahead'

export const KNOWN_CONDITION_KEYS = [
  'tag', 'position', 'max_strength', 'min_strength', 'strength', 'count', 'slot',
  'tactic_style', 'power', 'slot_number', 'tactic'
]

const lower = v => String(v).toLowerCase()
const isDict = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const toInt = v => {
  const n = parseInt(v, 10)
  return Number.isNaN(n) ? 0 : n
}

// Catalog CustomData of a feature → { effects, icons }. Tactic features are an object
// { learn, effects, icons }; player / slot features are the effect(s) themselves.
export function splitFeatureData(customData) {
  if (isDict(customData) && 'effects' in customData) {
    return { effects: customData.effects, icons: parseOverride(customData.icons) }
  }
  return { effects: customData, icons: [] }
}

// Rows of a feature: hand-made from the catalog, else built from the effects.
// ownerPositions — a player skill: its `positions` are where the skill switches on.
export function featureRows(customData, ownerPositions = false) {
  const { effects, icons } = splitFeatureData(customData)
  if (icons.length > 0) return icons
  return rowsForEffects(effects, ownerPositions)
}

export function rowsForEffects(effectData, ownerPositions = false) {
  const effects = Array.isArray(effectData) ? effectData : [effectData]
  const out = []
  for (const effect of effects) {
    if (!isDict(effect) || Object.keys(effect).length === 0) return []
    const row = rowForEffect(effect, ownerPositions)
    if (row.length === 0) return []
    out.push(row)
  }
  return out
}

export function rowForEffect(effect, ownerPositions = false) {
  const action = String(effect.action ?? 'add')
  if (action === 'multiplier_bonus') return multiplierRow(effect)
  if (!['add', 'sub', 'add_count', 'sub_count', 'add_per_unit'].includes(action)) return []
  const stat = statCode(String(effect.parameter ?? ''))
  if (stat === '') return []
  const value = toInt(effect.value ?? 0)
  const amount = [action.startsWith('sub') ? 'op:minus' : 'op:plus', String(Math.abs(value))]

  let condition = effect.condition ?? {}
  if (!isDict(condition)) return []
  for (const key of Object.keys(condition)) {
    if (!KNOWN_CONDITION_KEYS.includes(key)) return []
  }

  const prefix = []
  const per = []
  const who = []

  const targets = Array.isArray(effect.targets) ? effect.targets : [effect.target ?? 'each']
  const adjacentFirst = targets.includes('adjacent') && 'position' in condition
  if (adjacentFirst) prefix.push(ADJACENT)
  if (action === 'add_per_unit') {
    if (!('position' in condition) || Object.keys(condition).length !== 1) return []
    per.push('pos:' + lower(condition.position))
    condition = {}
  }

  const count = condition.count ?? null
  if (isDict(count) && 'position' in count) {
    prefix.push(`=${toInt(count.total ?? 0)}`)
    prefix.push('pos:' + lower(count.position))
  } else if (isDict(count)) {
    if (String(count.type ?? '') !== 'tag' || String(count.rule ?? '') !== 'unique') return []
    if ('base' in count) per.push(String(toInt(count.base)), 'op:minus')
    per.push('tag:unique')
  } else if (count !== null) {
    prefix.push(`=${toInt(count)}`)
  }

  const positions = []
  if (!ownerPositions) {
    for (const pos of effect.positions ?? []) positions.push('pos:' + lower(pos))
  }
  if ('slot' in condition) {
    if (String(condition.slot) !== 'any_next') return []
    who.push(...positions)
    prefix.push(AHEAD)
  } else {
    prefix.push(...positions)
  }
  if ('position' in condition) prefix.push('pos:' + lower(condition.position))
  if ('tag' in condition) prefix.push('tag:' + lower(condition.tag))
  if ('tactic_style' in condition) prefix.push('style:' + lower(condition.tactic_style))
  if ('slot_number' in condition) prefix.push(`slot:${toInt(condition.slot_number)}`)
  if ('power' in condition) {
    if (String(condition.power) !== 'below' || !targets.includes('adjacent')) return []
    prefix.push(ADJACENT, 'stat:power', 'op:lt', SELF)
  }
  if ('tactic' in condition) return []
  const own = 'position' in condition ? [] : [SELF]
  if ('max_strength' in condition) {
    prefix.push(...own, 'stat:power', 'op:lte', String(toInt(condition.max_strength)))
  }
  if ('min_strength' in condition) {
    prefix.push(...own, 'stat:power', 'op:gte', String(toInt(condition.min_strength)))
  }
  if ('strength' in condition) {
    if (String(condition.strength) !== 'less_than_captain') return []
    prefix.push(...own, 'stat:power', 'op:lt', 'who:captain')
  }

  for (const target of targets) {
    switch (String(target)) {
      case 'each': case 'self': case 'position':
        if (targets.length > 1) who.push(SELF)
        break
      case 'adjacent':
        if (targets.length > 1 || !(adjacentFirst || 'power' in condition)) who.push(ADJACENT)
        break
      case 'captain': case 'team': case 'pair':
        if (targets.length > 1) return []
        break
      default:
        return []
    }
  }
  switch (targets.length === 1 ? String(targets[0]) : 'self') {
    case 'each': case 'self': case 'position': case 'adjacent':
      break
    case 'captain':
      who.push('who:captain')
      break
    case 'team':
      who.push('who:team')
      break
    case 'pair': {
      const pair = effect.pair ?? {}
      if (!isDict(pair) || !('own_tag' in pair) || !('opponent_tag' in pair)) return []
      per.push('tag:' + lower(pair.own_tag), 'who:opponent', 'tag:' + lower(pair.opponent_tag))
      break
    }
    default:
      return []
  }

  const row = []
  if (per.length > 0) {
    row.push(...prefix, ...per, PER, ...who, ...amount, stat)
    return row
  }
  if (prefix.length === 0) {
    row.push(...who)
    if (who.length > 0) row.push(THEN)
  } else {
    row.push(...prefix, THEN, ...who)
  }
  row.push(...amount, stat)
  return row
}

// Hand-made iconography → array of rows. Takes one row (array of strings) or several.
export function parseOverride(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return []
  const rowsRaw = Array.isArray(raw[0]) ? raw : [raw]
  return rowsRaw.filter(Array.isArray).map(r => r.map(String))
}

// A code with a colon is a picture; without — text
export function isGlyph(code) {
  return code.includes(':')
}

// «tag:aggressive» → images/infographic/tag/aggressive.png (dir per size set)
export function glyphPath(code, dir = 'images/infographic') {
  const i = code.indexOf(':')
  return `${dir}/${code.slice(0, i)}/${code.slice(i + 1)}.png`
}

function multiplierRow(effect) {
  const condition = effect.condition ?? {}
  if (!isDict(condition) || String(condition.tactic ?? '') !== 'have_bonus_for_me') return []
  const factor = Number(effect.factor ?? 1)
  return ['×' + String(factor), 'stat:tactic']
}

function statCode(parameter) {
  switch (parameter) {
    case '': case 'power': return 'stat:power'
    case 'defense': return 'stat:defense'
    case 'attack': return 'stat:attack'
  }
  return ''
}
