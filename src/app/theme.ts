// 축제의 주색(#RRGGBB) 하나로 브랜드 색과 버튼 그라데이션을 만든다.
const VARIABLES = ['--color-brand', '--brand-from', '--brand-to', '--brand-strong']

function mix(hex: string, target: number, amount: number) {
  const value = parseInt(hex.slice(1), 16)
  const channel = (shift: number) => {
    const c = (value >> shift) & 255
    return Math.round(c + (target - c) * amount)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(16)}${channel(8)}${channel(0)}`
}
export const isHexColor = (value: string) => /^#[0-9a-fA-F]{6}$/.test(value)

/** 색을 입히고, 되돌리는 함수를 돌려준다. 값이 없거나 잘못되면 기본 녹색을 쓴다. */
export function applyBrandColor(color: string | null) {
  const root = document.documentElement
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  const defaultMeta = meta?.content
  if (!color || !isHexColor(color)) return undefined
  root.style.setProperty('--color-brand', color)
  root.style.setProperty('--brand-from', mix(color, 0, 0.12))
  root.style.setProperty('--brand-to', mix(color, 255, 0.18))
  root.style.setProperty('--brand-strong', mix(color, 255, 0.1))
  if (meta) meta.content = color
  return () => {
    VARIABLES.forEach((name) => root.style.removeProperty(name))
    if (meta && defaultMeta) meta.content = defaultMeta
  }
}
