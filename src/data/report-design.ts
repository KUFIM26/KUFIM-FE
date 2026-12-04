import i18n from '../i18n'

import { figmaAssets } from './figma-assets'

const base = '/assets/figma/reports'
export const reportAssets = {
  back: figmaAssets['31:385'].imgVector,
  heading: figmaAssets['17:303'].imgVector4,
  info: `${base}/254-2/8b81a.svg`,
  phone: `${base}/254-2/fb314.svg`,
  location: `${base}/254-2/411ab.svg`,
  arrow: figmaAssets['94:255'].imgFrame1597881180,
  check: `${base}/254-78/6e80b.svg`,
}
export function reportDate(value: string) {
  const date = new Date(value)
  const day = date
    .toLocaleDateString('en-GB', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit' })
    .split('/')
  const time = date.toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
  })
  return `${day[1]}.${day[0]}. ${time}`
}
export function reportElapsed(minutes: number) {
  const value = Math.max(0, Math.floor(minutes))
  if (value < 60) return i18n.t('time.minutesAgo', { n: value })
  if (value < 1440) return i18n.t('time.hoursAgo', { n: Math.floor(value / 60) })
  return i18n.t('time.daysAgo', { n: Math.floor(value / 1440) })
}
/** 축제 설정의 상황실 번호를 전화 링크로. 번호가 없으면 null이고 전화 버튼을 숨긴다. */
export const telHref = (phone: string | null) => {
  const digits = phone?.replace(/[^0-9+]/g, '')
  return digits ? `tel:${digits}` : null
}
