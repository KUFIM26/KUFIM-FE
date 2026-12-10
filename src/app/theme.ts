// 축제의 주색(#RRGGBB) 하나로 브랜드 색, 버튼 그라데이션, 글자색, 배경 계열색을 만든다.
const VARIABLES = [
  '--color-brand',
  '--brand-from',
  '--brand-to',
  '--brand-strong',
  '--color-on-brand',
  '--on-brand-icon',
  '--color-brand-ink',
  '--color-canvas',
  '--canvas-deep',
  '--page-bg',
  '--brand-tint',
  '--brand-tint-strong',
  '--brand-line',
  '--brand-dim',
  '--brand-soft',
  '--status-mid',
  '--status-deep',
]
const INK = '#111111'

const channels = (hex: string) => {
  const value = parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}
function mix(hex: string, target: number, amount: number) {
  return `#${channels(hex)
    .map((c) =>
      Math.round(c + (target - c) * amount)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}
/** WCAG 상대 휘도 (0 검정 ~ 1 흰색) */
function luminance(hex: string) {
  const [r, g, b] = channels(hex).map((c) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** 흰색과의 명암비가 3:1에 못 미치면 연한 색으로 본다. 흰 글자를 올리거나 흰 바탕에 글자로 쓰면 읽히지 않는다. */
export const isLightColor = (hex: string) => 1.05 / (luminance(hex) + 0.05) < 3
export const isHexColor = (value: string) => /^#[0-9a-fA-F]{6}$/.test(value)

/** 색을 입히고, 되돌리는 함수를 돌려준다. 값이 없거나 잘못되면 기본 녹색을 쓴다. */
export function applyBrandColor(color: string | null) {
  const root = document.documentElement
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  const defaultMeta = meta?.content
  if (!color || !isHexColor(color)) return undefined
  const light = isLightColor(color)
  const values: Record<string, string> = {
    '--color-brand': color,
    '--brand-from': mix(color, 0, 0.12),
    '--brand-to': mix(color, 255, 0.18),
    '--brand-strong': mix(color, 255, 0.1),
    // 주색 위에 올리는 글자와 아이콘: 연한 색이면 검정
    '--color-on-brand': light ? INK : '#ffffff',
    '--on-brand-icon': light ? 'brightness(0)' : 'none',
    // 흰 바탕에 주색으로 쓰는 글자: 연한 색이면 검정
    '--color-brand-ink': light ? INK : color,
    // 배경과 옅은 면은 주색 계열로 따라간다
    '--color-canvas': mix(color, 255, 0.93),
    '--canvas-deep': mix(color, 255, 0.89),
    '--page-bg': mix(color, 255, 0.88),
    '--brand-tint': mix(color, 255, 0.93),
    '--brand-tint-strong': mix(color, 255, 0.88),
    '--brand-line': mix(color, 255, 0.65),
    '--brand-dim': mix(mix(color, 0, 0.35), 128, 0.5),
    '--brand-soft': light ? color : mix(color, 255, 0.3),
    // 진행 단계 배지(접수는 --brand-strong): 단계가 나아갈수록 짙어진다. 연한 주색이면 글자가 검정이라 더 짙게 하지 않는다.
    '--status-mid': light ? color : mix(color, 0, 0.2),
    '--status-deep': light ? mix(color, 0, 0.12) : mix(color, 0, 0.45),
  }
  for (const [name, value] of Object.entries(values)) root.style.setProperty(name, value)
  if (meta) meta.content = color
  return () => {
    VARIABLES.forEach((name) => root.style.removeProperty(name))
    if (meta && defaultMeta) meta.content = defaultMeta
  }
}
