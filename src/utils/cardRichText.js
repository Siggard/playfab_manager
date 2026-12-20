// Card text → segments for the preview: Godot BBCode as the catalog uses it ([b], [img=N] /
// [img=WxH] with a res:// path) plus inline iconography codes in braces — «На выезде
// {op:minus}{1}{stat:power}» (format approved 2026-12-20: a brace holds one code of the
// same iconography as CustomData.icons; with a colon — a picture, without — bold text).
//
// Segment: { type: 'text', text, bold } | { type: 'img', path, width, height } |
//          { type: 'code', code } | { type: 'br' }

const TOKEN = /\[b\]|\[\/b\]|\[img(?:=(\d+)(?:x(\d+))?)?\]([^[]*)\[\/img\]|\{([^{}]+)\}|\n/g

export function parseCardText(text) {
  const out = []
  let bold = false
  let last = 0
  const pushText = t => {
    if (t) out.push({ type: 'text', text: t, bold })
  }
  for (const m of String(text || '').matchAll(TOKEN)) {
    pushText(text.slice(last, m.index))
    last = m.index + m[0].length
    if (m[0] === '[b]') bold = true
    else if (m[0] === '[/b]') bold = false
    else if (m[0] === '\n') out.push({ type: 'br' })
    else if (m[4] !== undefined) out.push({ type: 'code', code: m[4].trim() })
    else {
      const w = m[1] ? parseInt(m[1], 10) : null
      const h = m[2] ? parseInt(m[2], 10) : null
      out.push({ type: 'img', path: m[3].trim().replace(/^res:\/\//, ''), width: w, height: h })
    }
  }
  pushText(String(text || '').slice(last))
  return out
}

// Codes standing back to back ({op:minus}{1}{stat:power}) → one { type: 'codes', items }
// group, drawn without line breaks inside — the game puts U+2060 between them
export function groupCodes(segments) {
  const out = []
  for (const seg of segments) {
    const last = out[out.length - 1]
    if (seg.type === 'code' && last?.type === 'codes') last.items.push(seg.code)
    else if (seg.type === 'code') out.push({ type: 'codes', items: [seg.code] })
    else out.push(seg)
  }
  return out
}

// Braced codes that are pictures — for «нет значка» hints
export function cardTextCodes(text) {
  return parseCardText(text).filter(s => s.type === 'code').map(s => s.code)
}
