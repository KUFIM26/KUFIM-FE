import { useFestival } from '../app/festival-context'
import { useAuth } from '../app/auth-context'
import { useAction } from '../hooks/useResource'
import { RequestState } from '../components/RequestState'
import { localized, seoulDate } from '../apis/adapters'
import { Link as RouterLink } from 'react-router-dom'
import { Link } from '../router/festival-nav'
import { canManageAccounts, canManageFestival, canManageSchool } from '../app/access'
import { Page } from '../components/layout'
import { Asset, Card, SectionTitle } from '../components/ui'
import { figmaAssets as assets } from '../data/figma-assets'
import { useTranslation } from 'react-i18next'
import { LanguageToggle } from '../components/LanguageToggle'

const festivalDate = (value: string, language: string) => {
  const date = seoulDate(value)
  return language === 'ko'
    ? `${date.slice(5, 7)}월 ${date.slice(8, 10)}일`
    : new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
        timeZone: 'UTC',
        month: 'short',
        day: 'numeric',
      })
}

export default function MenuPage({ admin = false }: { admin?: boolean }) {
  const { festival, has, englishContent } = useFestival()
  const auth = useAuth()
  const action = useAction()
  const { t, i18n } = useTranslation()
  // 부스 관리자는 자기 부스의 웨이팅만, 그 위 역할은 축제의 모든 콘텐츠를 관리한다.
  const manager = canManageFestival(auth.account, festival)
  const item = (shown: boolean, label: string, to: string) => (shown ? [[label, to]] : [])
  const sections = admin
    ? [
        {
          title: t('menu.info'),
          items: [
            ...item(manager, '공지사항 등록', '/admin/notices'),
            ...item(manager, '무대 프로그램 관리', '/admin/performances'),
            ...item(manager, '부스 프로그램 관리', '/admin/booths'),
          ],
        },
        {
          title: t('menu.services'),
          items: [
            [t('menu.map'), '/map'],
            ...item(has('WAITING'), 'QR 웨이팅 관리', '/admin/waiting'),
            ...item(manager && has('CONGESTION'), '혼잡도 관리', '/admin/congestion'),
            ...item(manager && has('REPORT'), '긴급 신고 관리', '/admin/reports'),
            ...item(manager && has('LOST_FOUND'), '분실물센터 관리', '/admin/lost-items'),
          ],
        },
        {
          title: '축제 구성',
          items: [
            ...item(manager, '무대·구역 관리', '/admin/stages'),
            ...item(manager, '지도 도면 관리', '/admin/floorplan'),
            // 축제 밖의 화면이라 축제 주소를 붙이지 않는다.
            ...(canManageSchool(auth.account, festival.school.schoolId)
              ? [['축제 설정', `/admin/festivals/${festival.festivalId}/edit`, 'global']]
              : []),
            // 맡은 축제가 하나뿐이면 전체 관리(`/admin`)가 이 메뉴로 돌아오므로 여기서 바로 연다.
            ...(canManageAccounts(auth.account)
              ? [['관리자 계정 관리', '/admin/accounts', 'global']]
              : []),
            ['전체 관리', '/admin', 'global'],
          ],
        },
      ]
    : [
        {
          title: t('menu.info'),
          items: [
            [t('menu.notices'), '/notices'],
            [t('menu.programs'), '/performances'],
            [t('menu.booths'), '/booths'],
          ],
        },
        {
          title: t('menu.services'),
          items: [
            [t('menu.map'), '/map'],
            ...item(has('WAITING'), t('menu.waiting'), '/waiting'),
            ...item(has('REPORT'), t('menu.report'), '/report'),
            ...item(has('LOST_FOUND'), t('menu.lostFound'), '/lost-found'),
          ],
        },
        { title: t('menu.etc'), items: [[t('menu.guide'), '/guide']] },
      ]
  const logo = festival.logoUrl || festival.school.logoUrl
  return (
    <Page title={admin ? '관리자 메뉴' : t('menu.title')} plain nav>
      <div className={`page-pad !pt-6 ${admin ? 'gap-5' : '!gap-3'}`}>
        {admin && (
          <Card className="flex items-center gap-3 p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-line">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                className="fill-faint"
                aria-hidden="true"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20c0-3.3 3.6-5.5 8-5.5s8 2.2 8 5.5v1H4Z" />
              </svg>
            </span>
            <div>
              <p className="text-sm font-bold">{auth.account?.name || '관리자'} 님</p>
              <p className="mt-1 text-xs font-medium text-sub">안녕하세요.</p>
            </div>
            <button
              className="ml-auto shrink-0 rounded-full bg-brand-strong on-brand px-3.5 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              disabled={action.pending}
              onClick={() => void action.run(auth.logout)}
            >
              로그아웃
            </button>
          </Card>
        )}
        {admin && <RequestState error={action.error} />}
        <Card className="flex items-center gap-3 p-4">
          {logo ? (
            <img src={logo} alt="" className="size-10 shrink-0 rounded-xl object-cover" />
          ) : (
            <div className="flex size-10 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-strong on-brand text-xs font-bold text-white">
              <span>KU</span>
              <span>FIM</span>
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-medium text-sub">
              {localized(festival.school.name, festival.school.nameEn)}
              {!festival.isPublic && ' · 비공개'}
            </p>
            <p className="mt-0.5 text-sm font-bold">{localized(festival.name, festival.nameEn)}</p>
            <p className="mt-1 text-xs font-medium">
              {`${festivalDate(festival.startAt, i18n.language)} ~ ${festivalDate(festival.endAt, i18n.language)}`}
            </p>
          </div>
        </Card>

        {!admin && englishContent && (
          <Card className="flex items-center justify-between px-4 py-3 text-base font-bold text-muted">
            {t('common.language')}
            <LanguageToggle />
          </Card>
        )}
        {sections
          .filter((section) => section.items.length)
          .map((section) => (
            <section key={section.title} className="flex flex-col gap-2">
              <SectionTitle>{section.title}</SectionTitle>
              <Card className="overflow-hidden">
                {section.items.map(([label, to, scope]) => {
                  const Row = scope === 'global' ? RouterLink : Link
                  return (
                    <Row
                      key={label}
                      to={to}
                      className="flex min-h-14 items-center justify-between border-b border-line px-4 py-4 text-base font-bold text-muted last:border-0"
                    >
                      {label}
                      <Asset src={assets['94:255'].imgFrame1597881180} />
                    </Row>
                  )
                })}
              </Card>
            </section>
          ))}
      </div>
    </Page>
  )
}
