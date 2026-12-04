import { createContext, useContext } from 'react'
import type { Feature, Festival, Stage, Floorplan, MapPin } from '../apis/type'
import type { Booth, Notice, Performance } from '../data/models'

/** 주소의 `/{학교}/{축제}`로 찾은 축제. 축제 화면 전체가 이 값을 공유한다. */
export type FestivalIdentity = { festival: Festival; reload: () => Promise<void> }
export const FestivalIdentityContext = createContext<FestivalIdentity | null>(null)
export function useFestivalIdentity() {
  const value = useContext(FestivalIdentityContext)
  if (!value) throw new Error('FestivalLoader is required')
  return value
}

export type FestivalData = {
  festival: Festival
  stages: Stage[]
  floorplan: Floorplan | null
  pins: MapPin[]
  booths: Booth[]
  performances: Performance[]
  notices: Notice[]
  unreadNotifications: number
  /** 이 축제가 영어를 쓰는지. 쓸 때만 언어 전환과 관리자 영어 칸을 보여준다. */
  englishContent: boolean
  /** 축제가 끝났으면 방문자 화면은 읽기 전용이다. */
  ended: boolean
  has: (feature: Feature) => boolean
}
export const FestivalContext = createContext<
  (FestivalData & { refresh: () => Promise<void> }) | null
>(null)
export function useFestival() {
  const value = useContext(FestivalContext)
  if (!value) throw new Error('FestivalProvider is required')
  return value
}
/** 축제별 API 호출에 넣을 ID */
export const useFestivalId = () => useFestivalIdentity().festival.festivalId
