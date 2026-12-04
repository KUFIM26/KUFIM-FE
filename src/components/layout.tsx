import { FestivalLoader, FestivalProvider } from '../app/FestivalProvider'
import { FestivalContext } from '../app/festival-context'
import { useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link as RouterLink, Outlet, useLocation, useMatches } from 'react-router-dom'
import { festivalBaseOf, festivalRelative, isAdminPath } from '../router/paths'
import type { Feature } from '../apis/type'
import { Link } from '../router/festival-nav'
import { useNavigate } from '../router/festival-path'
import { Asset } from './ui'
import { figmaAssets as assets } from '../data/figma-assets'
import { BottomNav } from './BottomNav'
import { BottomNavActionContext } from './bottom-nav-context'
import { createPortal } from 'react-dom'
import { RequestState } from './RequestState'
import { useTranslation } from 'react-i18next'
import { applyLanguage, languageFor } from '../i18n'
import { LanguageToggle } from './LanguageToggle'
import { localized } from '../apis/adapters'

export function RootLayout() {
  const { pathname } = useLocation()
  const { t } = useTranslation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  // 축제 밖 화면: 관리자 화면은 항상 한국어, 나머지는 고른 언어. 축제 안은 FestivalLoader가 정한다.
  const inFestival = !!festivalBaseOf(pathname)
  useEffect(() => {
    if (!inFestival) applyLanguage(languageFor(pathname))
  }, [pathname, inFestival])
  return (
    <div className="app-shell">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3"
      >
        {t('common.skipToContent')}
      </a>
      <Outlet />
    </div>
  )
}
/** `/{학교}/{축제}` 아래 모든 화면의 틀. 축제를 찾고, 콘텐츠를 불러오고, 하단 내비를 그린다. */
export function FestivalLayout() {
  const { pathname } = useLocation()
  const [actionHost, setActionHost] = useState<HTMLDivElement | null>(null)
  const nav = useMatches().some((match) => (match.handle as { bottomNav?: boolean })?.bottomNav)
  const admin = isAdminPath(pathname)
  // 알림함은 축제와 콘텐츠를 불러오는 동안에도 같은 틀을 유지한다.
  const fallback =
    festivalRelative(pathname) === '/notifications'
      ? (state: { loading: boolean; error: string; retry: () => void }) => (
          <NotificationsLayout readAllDisabled>
            <div className="page-pad !gap-3">
              <RequestState {...state} />
            </div>
          </NotificationsLayout>
        )
      : undefined
  return (
    <FestivalLoader notFound={<NotFoundPage global />} fallback={fallback}>
      <BottomNavActionContext.Provider value={actionHost}>
        <FestivalProvider key={admin ? 'admin' : 'public'} fallback={fallback}>
          <Outlet />
        </FestivalProvider>
        <BottomNav visible={nav} actionRef={setActionHost} />
      </BottomNavActionContext.Provider>
    </FestivalLoader>
  )
}
/** 축제에서 꺼 둔 기능의 화면은 없는 화면으로 처리한다. */
export function FeatureRoute({ feature }: { feature: Feature }) {
  const context = useContext(FestivalContext)
  return context?.has(feature) ? <Outlet /> : <NotFoundPage />
}
/** 새로 접수하는 화면(웨이팅 등록, 신고 작성)은 축제가 끝나면 닫는다. 조회는 계속 된다. */
export function OpenFestivalRoute() {
  const context = useContext(FestivalContext)
  const { t } = useTranslation()
  if (!context?.ended) return <Outlet />
  return (
    <Page title={t('misc.endedTitle')} back="/">
      <div className="page-pad">
        <div className="card p-6 text-center text-sm">{t('misc.endedBody')}</div>
        <Link to="/" className="primary-button green-gradient">
          {t('misc.goHome')}
        </Link>
      </div>
    </Page>
  )
}
/** global: 축제 자체를 찾지 못했을 때. 축제 홈이 아니라 축제 선택 화면으로 보낸다. */
export function NotFoundPage({ global = false }: { global?: boolean }) {
  const { t } = useTranslation()
  const Home = global ? RouterLink : Link
  return (
    <Page title={t('misc.notFoundTitle')}>
      <div className="page-pad">
        <div className="card p-6 text-center">
          <p className="text-[48px] font-bold text-brand">404</p>
          <p className="mt-3 text-sm">{t('misc.notFoundBody')}</p>
        </div>
        <Home to="/" className="primary-button green-gradient">
          {t('misc.goHome')}
        </Home>
      </div>
    </Page>
  )
}
export function Header({
  title,
  back,
  plain = false,
  home = false,
  action,
  backIcon,
}: {
  title: string
  back?: string
  plain?: boolean
  home?: boolean
  action?: ReactNode
  backIcon?: string
}) {
  const navigate = useNavigate()
  const context = useContext(FestivalContext)
  const festival = context?.festival
  const unread = (context?.unreadNotifications ?? 0) > 0
  const { t } = useTranslation()
  useEffect(() => {
    document.title = festival
      ? `${title} · ${localized(festival.name, festival.nameEn)} · KUFIM`
      : `${title} · KUFIM`
  }, [title, festival])
  const goBack = () => {
    if (back !== undefined) navigate(back)
    else navigate(-1)
  }
  if (home)
    return (
      <header className="flex h-[75px] items-center justify-between px-5">
        <div>
          <p className="text-xs font-bold">
            KUFIM
            {festival && ` · ${localized(festival.school.name, festival.school.nameEn)}`}
          </p>
          <h1 className="mt-0.5 text-lg font-bold max-[360px]:text-base">
            {festival ? localized(festival.name, festival.nameEn) : t('header.fallbackTitle')}
          </h1>
        </div>
        {context?.englishContent && <LanguageToggle className="ml-auto" />}
        <Link
          to="/notifications"
          aria-label={t('header.notifications')}
          className={`relative flex size-9 shrink-0 ${context?.englishContent ? 'ml-2' : 'ml-auto'} items-center justify-center rounded-full bg-[#f3f3f3]`}
          data-unread={unread || undefined}
        >
          <Asset src={assets['17:303'].imgAkarIconsBell} />
          {unread && (
            <span
              aria-hidden="true"
              className="absolute top-1.5 left-6 size-[4.8px] rounded-full bg-[#ff5858]"
            />
          )}
        </Link>
      </header>
    )
  return (
    <header className={`flex h-[68px] items-center gap-4 bg-white px-5 ${plain ? 'pl-7' : ''}`}>
      {!plain && (
        <button
          type="button"
          aria-label={t('common.back')}
          onClick={goBack}
          className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#f3f3f3]"
        >
          <Asset src={backIcon ?? assets['31:385'].imgVector} className="rotate-180" />
        </button>
      )}
      <h1 className="min-w-0 flex-1 text-lg font-bold">{title}</h1>
      {action}
    </header>
  )
}
export function Page({
  title,
  back,
  plain,
  nav = false,
  navAction,
  home,
  action,
  children,
  className = '',
  backIcon,
}: {
  title: string
  back?: string
  plain?: boolean
  nav?: boolean
  navAction?: ReactNode
  home?: boolean
  action?: ReactNode
  children: ReactNode
  className?: string
  backIcon?: string
}) {
  const actionHost = useContext(BottomNavActionContext)
  return (
    <>
      {nav && navAction && actionHost && createPortal(navAction, actionHost)}
      <Header
        title={title}
        back={back}
        plain={plain}
        home={home}
        action={action}
        backIcon={backIcon}
      />
      <main
        id="main-content"
        className={`page-surface ${nav ? 'page-with-nav' : ''} ${className}`}
        style={
          home
            ? {
                minHeight: 'calc(100dvh - 75px)',
                backgroundImage: `url(${assets['17:303'].imgRectangle15}), linear-gradient(white, white)`,
                backgroundSize: 'auto, 100% 1626px',
              }
            : undefined
        }
      >
        {children}
      </main>
    </>
  )
}
export function BottomActions({ children }: { children: ReactNode }) {
  return <div className="bottom-actions">{children}</div>
}

// Share the same frame before and after catalog loading, including on a direct reload.
export function NotificationsLayout({
  children,
  readAllDisabled,
  onReadAll,
}: {
  children: ReactNode
  readAllDisabled: boolean
  onReadAll?: () => void
}) {
  const { t } = useTranslation()
  return (
    <Page
      title={t('notifications.title')}
      back="/"
      className="notifications-page"
      action={
        <button
          disabled={readAllDisabled}
          className="text-xs font-bold text-brand underline disabled:opacity-50"
          onClick={onReadAll}
        >
          {t('notifications.readAll')}
        </button>
      }
    >
      {children}
    </Page>
  )
}
