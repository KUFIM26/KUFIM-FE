import { useNotificationApi } from '../hooks/useNotificationApi'
import { useAction, useResource } from '../hooks/useResource'
import { RequestState } from '../components/RequestState'
import { seoulDate } from '../apis/adapters'
import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Link } from '../router/festival-nav'
import { useNavigate } from '../router/festival-path'
import { useFestival, useFestivalId } from '../app/festival-context'
import { Page, BottomActions, NotificationsLayout } from '../components/layout'
import { Asset, Card, Chips, EmptyState } from '../components/ui'
import { EmergencyBanner } from '../components/festival'
import { figmaAssets as assets } from '../data/figma-assets'
import { noticeCategories } from '../data/models'
import type { Notice } from '../data/models'
import type { Notification } from '../apis/type'
import { NotFoundPage } from './UtilityPages'
import { useTranslation } from 'react-i18next'
import { useLabel } from '../i18n/label'

function NoticeRows({
  items,
  admin = false,
  notifications = false,
  read = false,
  onRead,
  children,
}: {
  items: Notice[]
  admin?: boolean
  notifications?: boolean
  read?: boolean
  onRead?: (id: string) => void
  children?: ReactNode
}) {
  const label = useLabel()
  return (
    <Card className="overflow-hidden">
      {items.map((item) => (
        <Link
          key={item.id}
          to={admin ? `/admin/notices/${item.id}/edit` : `/notices/${item.id}`}
          onClick={() => onRead?.(item.id)}
          className={`flex min-h-[50px] items-center gap-2 border-b border-[#eee] px-4 py-2 last:border-0 ${notifications && !read && item.unread ? 'bg-[var(--brand-soft,#57aa5a)]/15' : ''}`}
        >
          <span
            className={`w-[3px] self-stretch ${notifications && (read || !item.unread) ? 'bg-[#d4d4d4]' : item.unread && !read ? 'bg-brand' : 'bg-[#383838]'}`}
          />
          {!read && item.unread && (
            <span className="flex size-[19px] shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
              N
            </span>
          )}
          <div
            className={`min-w-0 flex-1 ${notifications && (read || !item.unread) ? 'text-[#d4d4d4]' : 'text-[#383838]'}`}
          >
            <h2 className="text-sm font-bold">{item.title}</h2>
            <p className="mt-1 flex items-center gap-2 text-[10px] font-medium">
              {item.date}
              <span className="rounded-full bg-[#eee] px-1 text-[6px]">{label(item.category)}</span>
            </p>
          </div>
          <Asset src={assets['94:255'].imgFrame1597881180} />
        </Link>
      ))}
      {children}
    </Card>
  )
}
export function NoticesPage({ admin = false }: { admin?: boolean }) {
  const { notices } = useFestival()
  const [params, setParams] = useSearchParams()
  const category = params.get('category') || '전체'
  const { t } = useTranslation()
  const label = useLabel()
  const urgent = notices.find((n) => n.category === '긴급')
  const rows = notices.filter(
    (n) => n.id !== urgent?.id && (category === '전체' || n.category === category),
  )
  return (
    <Page
      title={admin ? '공지사항 등록' : t('notices.title')}
      back={admin ? '/admin' : '/'}
      className={admin ? 'pb-28' : ''}
    >
      <div className="page-pad !gap-3">
        {urgent && <EmergencyBanner notice={urgent} admin={admin} />}
        <Chips
          options={noticeCategories}
          value={category}
          onChange={(v) => setParams({ category: v }, { replace: true })}
          format={label}
        />
        {rows.length ? (
          <NoticeRows items={rows} admin={admin} />
        ) : (
          <EmptyState>{t('notices.empty')}</EmptyState>
        )}
      </div>
      {admin && (
        <BottomActions>
          <Link to="/admin/notices/new" className="primary-button green-gradient">
            공지 등록하기
          </Link>
        </BottomActions>
      )}
    </Page>
  )
}
export function NoticeDetailPage() {
  const { id } = useParams()
  const { notices } = useFestival()
  const { t } = useTranslation()
  const label = useLabel()
  const item = notices.find((n) => n.id === id)
  if (!item) return <NotFoundPage />
  return (
    <Page title={t('notices.detail')} back="/notices">
      <div className="page-pad !gap-3 !pt-[22px]">
        <section
          className={`${item.category === '긴급' ? 'red-gradient' : 'green-gradient'} rounded-xl p-3.5 text-white shadow-card`}
        >
          <p className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-white/45 px-2 py-px font-bold">
              {label(item.category)}
            </span>
            {item.date}
          </p>
          <h2 className="mt-2 text-lg font-bold">{item.title}</h2>
        </section>
        <Card className="p-4">
          <p className="whitespace-pre-line text-xs">{item.body}</p>
        </Card>
      </div>
    </Page>
  )
}
const notificationDate = (value: string) => {
  const day = seoulDate(value).slice(5).replace('-', '.')
  const time = new Date(value).toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
  })
  return `${day}. ${time}`
}

// 서버는 알림 제목을 한국어로만 만든다. 영어 화면에서는 종류를 보고 제목을 다시 만든다.
// 공지 알림은 공지의 영어 제목을, 신고 알림은 방문자가 쓴 신고 제목을 그대로 살린다.
const reportTitle =
  /^\[신고\] (.+) (처리 안내가 업데이트되었습니다|상태가 .+\(으\)로 변경되었습니다)$/
function useNotificationTitle() {
  const { notices } = useFestival()
  const { t, i18n } = useTranslation()
  return (item: Notification) => {
    if (i18n.language !== 'en') return item.title
    if (item.type === 'NOTICE')
      return notices.find((notice) => notice.id === String(item.noticeId))?.title || item.title
    if (item.type === 'WAITING_CALL') return t('notifications.waitingCall')
    if (item.type === 'WAITING_AUTO_CANCELED') return t('notifications.waitingAutoCanceled')
    const report = reportTitle.exec(item.title)
    if (!report) return t('notifications.reportUpdated')
    return t(
      report[2].startsWith('처리') ? 'notifications.reportNote' : 'notifications.reportStatus',
      {
        title: report[1],
      },
    )
  }
}

export function NotificationsPage() {
  const [page, setPage] = useState(0)
  const festivalId = useFestivalId()
  const loader = useCallback(
    async () => (await useNotificationApi.findAll(festivalId, page)).data.data,
    [festivalId, page],
  )
  const resource = useResource(loader, 10000)
  const action = useAction()
  const { notices, refresh } = useFestival()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const label = useLabel()
  const title = useNotificationTitle()
  return (
    <NotificationsLayout
      readAllDisabled={action.pending || !resource.data?.unreadCount}
      onReadAll={() =>
        void action.run(async () => {
          await useNotificationApi.readAll(festivalId)
          await resource.refresh()
          void refresh()
        })
      }
    >
      <div className="page-pad !gap-3">
        <RequestState
          loading={resource.loading}
          error={resource.error}
          retry={() => void resource.refresh()}
        />
        <RequestState error={action.error} />
        {resource.data && (
          <p role="status" aria-live="polite" className="sr-only">
            {t('notifications.unreadCount', { n: resource.data.unreadCount })}
          </p>
        )}
        {!!resource.data?.content.length && (
          <Card className="overflow-hidden">
            <ul aria-label={t('notifications.list')}>
              {resource.data.content.map((item) => {
                const unread = !item.readAt
                const to = item.reportId
                  ? `/report/${item.reportId}`
                  : item.noticeId
                    ? `/notices/${item.noticeId}`
                    : '/waiting'
                const category =
                  item.type === 'NOTICE'
                    ? notices.find((notice) => notice.id === String(item.noticeId))?.category ||
                      '공지'
                    : null
                return (
                  <li
                    key={item.notificationId}
                    className="border-b-[0.5px] border-[#d9d9d9] last:border-0"
                  >
                    <Link
                      to={to}
                      aria-busy={action.pending || undefined}
                      onClick={(event) => {
                        if (action.pending) {
                          event.preventDefault()
                          return
                        }
                        if (!unread) return
                        event.preventDefault()
                        void action.run(async () => {
                          await useNotificationApi.read(item.notificationId)
                          await resource.refresh()
                          void refresh()
                          navigate(to)
                        })
                      }}
                      className={`flex min-h-[49px] items-center gap-2.5 px-4 py-2 ${unread ? 'bg-[var(--brand-soft,#57aa5a)]/15 text-[#383838]' : 'text-[#d4d4d4]'}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-[33px] w-[3px] shrink-0 ${unread ? 'bg-[#383838]' : 'bg-[#d4d4d4]'}`}
                      />
                      {unread && (
                        <span
                          aria-label={t('notifications.unread')}
                          className="flex size-[19px] shrink-0 items-center justify-center rounded-full bg-brand text-[11.875px] font-bold text-white"
                        >
                          N
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-sm leading-[17px] font-bold">{title(item)}</h2>
                        <div className="mt-1 flex items-center gap-2 text-[10px] leading-3 font-medium">
                          <time dateTime={item.createdAt}>{notificationDate(item.createdAt)}</time>
                          {unread && category && (
                            <span className="flex h-[12.262px] items-center rounded-full bg-[#eee] px-[4.598px] text-[7.664px] font-semibold text-[#383838]">
                              {label(category)}
                            </span>
                          )}
                        </div>
                      </div>
                      <Asset src={assets['94:255'].imgFrame1597881180} className="shrink-0" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Card>
        )}
        {resource.data?.content.length === 0 && <EmptyState>{t('notifications.empty')}</EmptyState>}
        {resource.data && resource.data.totalPages > 1 && (
          <div className="flex justify-between text-sm">
            <button disabled={page === 0 || action.pending} onClick={() => setPage((p) => p - 1)}>
              {t('ui.prev')}
            </button>
            <span>
              {page + 1} / {resource.data.totalPages}
            </span>
            <button
              disabled={page + 1 >= resource.data.totalPages || action.pending}
              onClick={() => setPage((p) => p + 1)}
            >
              {t('ui.next')}
            </button>
          </div>
        )}
      </div>
    </NotificationsLayout>
  )
}
