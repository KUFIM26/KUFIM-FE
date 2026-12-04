import { useCallback, useEffect, useMemo } from 'react'
import i18n, { applyLanguage, preferredLanguage } from '../i18n'
import type { ReactNode } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useResource } from '../hooks/useResource'
import { useFestivalApi } from '../hooks/useFestivalApi'
import { useBoothApi } from '../hooks/useBoothApi'
import { useFacilityApi } from '../hooks/useFacilityApi'
import { usePerformanceApi } from '../hooks/usePerformanceApi'
import { useNoticeApi } from '../hooks/useNoticeApi'
import { useNotificationApi } from '../hooks/useNotificationApi'
import { pollEvery, useRealtimeConnected, useTopic, useTopics } from '../apis/realtime'
import { isNotFound } from '../apis/axios'
import type { Feature } from '../apis/type'
import { boothView, facilityView, noticeView, performanceView } from '../apis/adapters'
import { RequestState } from '../components/RequestState'
import { FestivalContext, FestivalIdentityContext, useFestivalIdentity } from './festival-context'
import { useAuth } from './auth-context'
import { canManageFestival } from './access'
import { isAdminPath } from '../router/paths'
import { applyBrandColor } from './theme'

const DEFAULT_TITLE = 'KUFIM'

/** 주소의 학교·축제 슬러그로 축제를 찾는다. 없거나 비공개면 notFound를 그린다. */
export function FestivalLoader({
  children,
  notFound,
  fallback,
}: {
  children: ReactNode
  notFound: ReactNode
  /** 축제를 찾는 동안과 실패했을 때 그릴 화면 */
  fallback?: (state: { loading: boolean; error: string; retry: () => void }) => ReactNode
}) {
  const { schoolSlug = '', festivalSlug = '' } = useParams()
  const { pathname } = useLocation()
  const loader = useCallback(
    async () =>
      useFestivalApi
        .find(schoolSlug, festivalSlug)
        .then((r) => r.data.data)
        .catch((e) => {
          if (isNotFound(e)) return null
          throw e
        }),
    [schoolSlug, festivalSlug],
  )
  const resource = useResource(loader)
  const festival = resource.data
  const { refresh } = resource
  const reload = useCallback(async () => {
    await refresh()
  }, [refresh])
  const identity = useMemo(() => (festival ? { festival, reload } : null), [festival, reload])

  // 축제의 주색을 화면 전체에 입힌다. 축제를 벗어나면 기본색으로 돌아간다.
  const primaryColor = festival?.primaryColor ?? null
  useEffect(() => applyBrandColor(primaryColor), [primaryColor])

  // 관리자 화면은 항상 한국어. 방문자 화면은 축제가 영어를 쓸 때만 고른 언어를 따른다.
  const english = !!festival?.features.includes('ENGLISH')
  const admin = isAdminPath(pathname)
  useEffect(() => {
    if (festival) applyLanguage(admin || !english ? 'ko' : preferredLanguage())
  }, [festival, admin, english])

  useEffect(() => () => void (document.title = DEFAULT_TITLE), [])

  if (resource.data === undefined) {
    const state = {
      loading: resource.loading,
      error: resource.error,
      retry: () => void resource.refresh(),
    }
    return fallback ? fallback(state) : <RequestState {...state} />
  }
  if (!identity) return notFound
  return (
    <FestivalIdentityContext.Provider value={identity}>{children}</FestivalIdentityContext.Provider>
  )
}

export function FestivalProvider({
  children,
  admin = false,
  fallback,
}: {
  children: ReactNode
  admin?: boolean
  fallback?: (state: { loading: boolean; error: string; retry: () => void }) => ReactNode
}) {
  const { account } = useAuth()
  const { festival, reload } = useFestivalIdentity()
  const id = festival.festivalId
  // 콘텐츠 관리자는 비공개 항목까지 담긴 관리자 목록을 본다.
  const manager = admin && canManageFestival(account, festival)
  const loader = useCallback(async () => {
    const [stageRes, map, pinRes, facilityRes, performanceRes] = await Promise.all([
      useFestivalApi.stages(id),
      useFestivalApi
        .map(id)
        .then((r) => r.data.data.floorplan)
        .catch((e) => {
          if (isNotFound(e)) return null
          throw e
        }),
      useFestivalApi.pins(id),
      manager ? useFacilityApi.adminFindAll(id) : useFacilityApi.findAll(id),
      manager ? usePerformanceApi.adminFindAll(id) : usePerformanceApi.findAll(id),
    ])
    const stages = stageRes.data.data
    return {
      stages,
      floorplan: map,
      pins: pinRes.data.data,
      facilities: facilityRes.data.data.map(facilityView),
      performances: performanceRes.data.data.map((p) => performanceView(p, stages)),
    }
  }, [id, manager])
  const live = useRealtimeConnected()
  const resource = useResource(loader)
  const boothLoader = useCallback(
    async () =>
      (await (admin ? useBoothApi.adminFindAll(id) : useBoothApi.findAll(id))).data.data.map(
        boothView,
      ),
    [id, admin],
  )
  const noticeLoader = useCallback(
    async () => (await useNoticeApi.findAll(id)).data.data.map(noticeView),
    [id],
  )
  const boothResource = useResource(boothLoader, pollEvery(live, 15000))
  const noticeResource = useResource(noticeLoader, pollEvery(live, 15000))
  // The home bell badge follows the server unread count; admins have no visitor inbox.
  const unreadLoader = useCallback(
    async () => (admin ? 0 : (await useNotificationApi.findAll(id, 0, 1)).data.data.unreadCount),
    [id, admin],
  )
  const unreadResource = useResource(unreadLoader, pollEvery(live, 15000))
  const waiting = festival.features.includes('WAITING')
  useTopics(
    waiting
      ? (boothResource.data ?? [])
          .filter((b) => b.waitingEnabled)
          .map((b) => `/topic/booth/${b.id}/waiting`)
      : [],
    boothResource.refresh,
  )
  const { refresh: refreshCatalog } = resource
  const { refresh: refreshBooths } = boothResource
  const { refresh: refreshNotices } = noticeResource
  const { refresh: refreshUnread } = unreadResource
  const refreshNoticeFeed = useCallback(async () => {
    await Promise.all([refreshNotices(), refreshUnread()])
  }, [refreshNotices, refreshUnread])
  useTopic(`/topic/festivals/${id}/notice`, refreshNoticeFeed)
  const refresh = useCallback(async () => {
    await Promise.all([reload(), refreshCatalog(), refreshBooths(), refreshNoticeFeed()])
  }, [reload, refreshCatalog, refreshBooths, refreshNoticeFeed])
  // 이름·소개는 불러올 때 현재 언어로 고르므로, 언어가 바뀌면 다시 불러온다.
  useEffect(() => {
    const reloadAll = () => void refresh()
    i18n.on('languageChanged', reloadAll)
    return () => i18n.off('languageChanged', reloadAll)
  }, [refresh])
  const has = useCallback(
    (feature: Feature) => festival.features.includes(feature),
    [festival.features],
  )
  const error = resource.error || boothResource.error || noticeResource.error
  const loading = resource.loading || boothResource.loading || noticeResource.loading
  if (!resource.data || !boothResource.data || !noticeResource.data) {
    const state = { loading, error, retry: () => void refresh() }
    return fallback ? fallback(state) : <RequestState {...state} />
  }
  return (
    <FestivalContext.Provider
      value={{
        ...resource.data,
        festival,
        booths: [...boothResource.data, ...resource.data.facilities],
        notices: noticeResource.data,
        unreadNotifications: unreadResource.data ?? 0,
        englishContent: has('ENGLISH'),
        ended: new Date(festival.serverTime) > new Date(festival.endAt),
        has,
        refresh,
      }}
    >
      <RequestState error={error} retry={() => void refresh()} />
      {children}
    </FestivalContext.Provider>
  )
}
