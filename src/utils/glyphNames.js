// Human names of iconography codes for hints in the editor (palette tooltips).
// Tag and position words follow FeatureText's ru table; an unknown code has no name —
// the hint then shows just the code.
const NAMES = {
  op: {
    plus: 'плюс', minus: 'минус', then: 'тогда (→)', per: 'за каждого (:)',
    lt: 'меньше', lte: 'не больше (≤)', gte: 'не меньше (≥)'
  },
  stat: { power: 'сила', attack: 'атака', defense: 'оборона', tactic: 'бонус от тактики' },
  who: { self: 'игрок (сам)', adjacent: 'сосед', captain: 'капитан', team: 'команда', opponent: 'соперник' },
  pos: { gk: 'вратарь', def: 'защитник', mid: 'полузащитник', att: 'нападающий' },
  tag: {
    aggressive: 'агрессивный', speed: 'быстрый', creative: 'креативный', strategist: 'стратег',
    cold_blooded: 'хладнокровный', hardy: 'выносливый', unique: 'уникальный профиль'
  },
  slot: { ahead: 'в слотах впереди' },
  time: { match: 'матч', week: 'неделя' },
  src: {
    base: 'источник: база', neighbor: 'источник: сосед', player_skill: 'источник: навык игрока',
    position: 'источник: позиция', slot_skill: 'источник: свойство слота', tactic: 'источник: тактика'
  }
}

export function glyphName(code) {
  const i = code.indexOf(':')
  if (i < 0) return ''
  const kind = code.slice(0, i)
  const name = code.slice(i + 1)
  if (kind === 'slot' && /^\d+$/.test(name)) return `слот ${name}`
  if (kind === 'style') return `стиль тактики: ${name.replace(/_/g, ' ')}`
  return NAMES[kind]?.[name] || ''
}
