// A feature in words: «Каждый агрессивный игрок получает +1 к силе».
//
// Port of FCM_2 scripts/shared/power/FeatureText.gd (Russian table only) — keep in step.
// parse() turns a catalog effect into meaning (a clause), render() puts it into words.
// An unknown effect gives no sentence — the game then shows the catalog description.

import { KNOWN_CONDITION_KEYS, splitFeatureData } from './featureIconography'

const W = {
  tags: {
    aggressive: { nom: 'агрессивный', acc: 'агрессивного' },
    speed: { nom: 'быстрый', acc: 'быстрого' },
    creative: { nom: 'креативный', acc: 'креативного' },
    strategist: { nom: 'стратег', acc: 'стратега', noun: true },
    cold_blooded: { nom: 'хладнокровный', acc: 'хладнокровного' },
    hardy: { nom: 'выносливый', acc: 'выносливого' }
  },
  positions: { gk: 'вратарь', def: 'защитник', mid: 'полузащитник', att: 'нападающий' },
  player: 'игрок', player_acc: 'игрока',
  or: ' или ', each: 'каждый ', one: 'один ',
  captain: 'капитан', team: 'команда', he: 'он',
  in_slot: 'в этом слоте',
  power_lte: 'силой не больше {n}', power_gte: 'силой не меньше {n}',
  weaker_captain: 'слабее капитана',
  gets: '{who} получает {amount} к силе',
  gives: '{who} даёт команде {amount} к {stat}',
  gets_stat: '{who} получает {amount} к {stat}',
  stats: { attack: 'атаке', defense: 'обороне' },
  only_one: 'если {who} в составе один, {pred}',
  ahead: 'если в слотах впереди есть {who}, {pred}',
  per_unique: '{pred} за каждый уникальный профиль в составе',
  per_missing: '{pred} за каждый уникальный профиль, которого не хватает до {base}',
  pair: 'за каждого {opp} соперника {pred}'
}

const isDict = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const toInt = v => {
  const n = parseInt(v, 10)
  return Number.isNaN(n) ? 0 : n
}
const fmt = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]))

// Sentences of a feature's CustomData, one per effect; [] — could not parse.
// inSlot — a slot feature: «игрок» means «игрок в этом слоте».
export function featureSentences(customData, inSlot = false) {
  const { effects } = splitFeatureData(customData)
  const list = Array.isArray(effects) ? effects : [effects]
  const out = []
  for (const effect of list) {
    const clause = isDict(effect) ? parse(effect, inSlot) : null
    if (!clause) return []
    out.push(render(clause))
  }
  return out
}

function parse(effect, inSlot) {
  const action = String(effect.action ?? 'add')
  if (!['add', 'sub', 'add_count', 'sub_count'].includes(action)) return null
  const c = {
    target: 'each', in_slot: inSlot, tag: '', positions: [], max_power: -1, min_power: -1,
    weaker_captain: false, only_one: false, ahead_tag: '', per: '', base: 0,
    pair_own: '', pair_opponent: '', amount: 0, stat: 'power'
  }
  c.stat = String(effect.parameter ?? 'power') || 'power'
  if (!['power', 'attack', 'defense'].includes(c.stat)) return null
  c.amount = toInt(effect.value ?? 0) * (action.startsWith('sub') ? -1 : 1)

  const condition = effect.condition ?? {}
  if (!isDict(condition)) return null
  for (const key of Object.keys(condition)) {
    if (!KNOWN_CONDITION_KEYS.includes(key)) return null
  }
  const tag = String(condition.tag ?? '').toLowerCase()
  const positions = (effect.positions ?? []).map(p => String(p).toLowerCase())
  if ('position' in condition) positions.push(String(condition.position).toLowerCase())

  if ('slot' in condition) {
    if (String(condition.slot) !== 'any_next') return null
    c.ahead_tag = tag
  } else {
    c.tag = tag
  }
  c.positions = positions
  c.max_power = 'max_strength' in condition ? toInt(condition.max_strength) : -1
  c.min_power = 'min_strength' in condition ? toInt(condition.min_strength) : -1
  if ('strength' in condition) {
    if (String(condition.strength) !== 'less_than_captain') return null
    c.weaker_captain = true
  }

  const count = condition.count ?? null
  if (isDict(count)) {
    if (String(count.type ?? '') !== 'tag' || String(count.rule ?? '') !== 'unique') return null
    c.per = 'base' in count ? 'missing_unique' : 'unique'
    c.base = toInt(count.base ?? 0)
  } else if (count !== null) {
    if (toInt(count) !== 1) return null
    c.only_one = true
  }

  switch (String(effect.target ?? 'each')) {
    case 'each': case 'self': case 'position':
      c.target = 'each'
      break
    case 'captain':
      c.target = 'captain'
      break
    case 'team':
      c.target = 'team'
      break
    case 'pair': {
      const pair = effect.pair ?? {}
      if (!isDict(pair) || !('own_tag' in pair) || !('opponent_tag' in pair)) return null
      c.per = 'pair'
      c.pair_own = String(pair.own_tag).toLowerCase()
      c.pair_opponent = String(pair.opponent_tag).toLowerCase()
      break
    }
    default:
      return null
  }
  if ((c.tag && !W.tags[c.tag]) || (c.ahead_tag && !W.tags[c.ahead_tag])) return null
  return c
}

function render(c) {
  let text
  switch (c.per) {
    case 'unique':
      text = fmt(W.per_unique, { pred: predicate(W.team, c) })
      break
    case 'missing_unique':
      text = fmt(W.per_missing, { pred: predicate(W.team, c), base: c.base })
      break
    case 'pair': {
      const own = W.one + nounPhrase(c.pair_own, [], 'nom')
      const opp = nounPhrase(c.pair_opponent, [], 'acc')
      text = fmt(W.pair, { opp, pred: predicate(own, c) })
      break
    }
    default:
      if (c.target === 'captain') text = predicate(W.captain, c)
      else if (c.target === 'team') text = predicate(W.team, c)
      else if (c.ahead_tag) {
        const who = nounPhrase(c.ahead_tag, [], 'nom')
        text = fmt(W.ahead, { who, pred: predicate(subject(c, false), c) })
      } else if (c.only_one) {
        const who = nounPhrase(c.tag, c.positions, 'nom')
        text = fmt(W.only_one, { who, pred: predicate(W.he, c) })
      } else {
        text = predicate(subject(c, !c.in_slot), c)
      }
  }
  return text.slice(0, 1).toUpperCase() + text.slice(1) + '.'
}

function subject(c, quantified) {
  const parts = [nounPhrase(c.tag, c.positions, 'nom')]
  if (c.max_power >= 0) parts.push(fmt(W.power_lte, { n: c.max_power }))
  if (c.min_power >= 0) parts.push(fmt(W.power_gte, { n: c.min_power }))
  if (c.weaker_captain) parts.push(W.weaker_captain)
  if (c.in_slot) parts.push(W.in_slot)
  let phrase = parts.join(' ')
  if (quantified && !(c.positions.length === 1 && c.positions[0] === 'gk')) phrase = W.each + phrase
  return phrase
}

function nounPhrase(tag, positions, kase) {
  let head = kase === 'nom' ? W.player : W.player_acc
  if (positions.length > 0) head = positions.map(p => W.positions[p] ?? p.toUpperCase()).join(W.or)
  if (!tag) return head
  const t = W.tags[tag]
  if (t.noun) return positions.length === 0 ? t[kase] : `${head}-${t[kase]}`
  return `${t[kase]} ${head}`
}

function predicate(who, c) {
  const amount = (c.amount >= 0 ? '+' : '−') + Math.abs(c.amount)
  if (c.stat === 'power') return fmt(W.gets, { who, amount })
  const key = c.target === 'team' ? 'gets_stat' : 'gives'
  return fmt(W[key], { who, amount, stat: W.stats[c.stat] })
}
