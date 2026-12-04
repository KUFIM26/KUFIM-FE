import type { FestivalSummary } from '../apis/type'
import { seoulDate } from '../apis/adapters'

export type Phase = 'ongoing' | 'upcoming' | 'ended'
/** 진행 상태는 저장된 값이 아니라 기간으로 계산한다. */
export function phaseOf(
  festival: Pick<FestivalSummary, 'startAt' | 'endAt'>,
  now = Date.now(),
): Phase {
  if (now > new Date(festival.endAt).getTime()) return 'ended'
  return now < new Date(festival.startAt).getTime() ? 'upcoming' : 'ongoing'
}
/** 2026.10.28 ~ 10.30 */
export function periodText(festival: Pick<FestivalSummary, 'startAt' | 'endAt'>) {
  const start = seoulDate(festival.startAt).replaceAll('-', '.')
  const end = seoulDate(festival.endAt).replaceAll('-', '.')
  if (start === end) return start
  return `${start} ~ ${end.slice(0, 4) === start.slice(0, 4) ? end.slice(5) : end}`
}
