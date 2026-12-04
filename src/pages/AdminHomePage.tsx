import { useCallback } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../app/auth-context'
import { canManageSchool, roleLabels } from '../app/access'
import { festivalAdminApi, schoolAdminApi } from '../apis/admin'
import type { AdminFestival } from '../apis/type'
import { useAction, useResource } from '../hooks/useResource'
import { Page } from '../components/layout'
import { Asset, Card, EmptyState, SectionTitle } from '../components/ui'
import { figmaAssets as assets } from '../data/figma-assets'
import { RequestState } from '../components/RequestState'
import { festivalPath } from '../router/paths'
import { periodText, phaseOf } from '../data/festival-phase'

// 관리자 메뉴의 줄과 같은 모양
const menuRow =
  'flex min-h-14 items-center justify-between border-b border-[#eee] px-4 py-4 text-base font-bold text-[#383838] last:border-0'

/** 축제 한 줄: 관리 화면으로 들어가거나 설정을 연다. */
export function FestivalRow({
  festival,
  editable,
}: {
  festival: AdminFestival
  editable: boolean
}) {
  // 상태는 색으로만 구분한다. 방문자에게 열려 있으면 초록, 끝났거나 비공개면 회색.
  const ended = phaseOf(festival) === 'ended'
  const open = festival.isPublic && !ended
  const state = !festival.isPublic ? '비공개' : ended ? '종료' : '공개'
  return (
    <div className="flex items-center gap-2 border-b border-[#eee] p-4 last:border-0">
      <Link
        to={festivalPath(festival.school.slug, festival.slug, '/admin')}
        className="min-w-0 flex-1"
        data-state={state}
      >
        <span className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`size-2 shrink-0 rounded-full ${open ? 'bg-brand' : 'bg-[#c4c4c4]'}`}
          />
          <strong
            className={`min-w-0 truncate text-base ${open ? 'text-brand-ink' : 'text-[#8a8a8a]'}`}
          >
            {festival.name}
          </strong>
          <span className="sr-only">{state}</span>
        </span>
        <span className="mt-1 block pl-4 text-xs font-medium text-[#6b6b6b]">
          {!festival.isPublic && '비공개 · '}
          {periodText(festival)} · /{festival.school.slug}/{festival.slug}
        </span>
      </Link>
      {editable && (
        <Link
          to={`/admin/festivals/${festival.festivalId}/edit`}
          className="shrink-0 rounded-full bg-[#eee] px-3 py-1.5 text-xs font-bold text-[#383838]"
        >
          설정
        </Link>
      )}
    </div>
  )
}

/** `/admin` — 역할에 맞는 관리 범위를 보여준다. */
export function AdminHomePage() {
  const { account, logout } = useAuth()
  const action = useAction()
  const role = account?.role
  // 학교·축제 목록은 학교 단위 이상의 관리자만 서버에서 받는다.
  const wide = role === 'SUPER_ADMIN' || role === 'SCHOOL_ADMIN'
  const loader = useCallback(async () => {
    if (!wide) return null
    const [schools, festivals] = await Promise.all([schoolAdminApi.list(), festivalAdminApi.list()])
    return { schools, festivals }
  }, [wide])
  const resource = useResource(loader)
  if (!account) return null
  // 맡은 축제가 하나뿐인 축제·부스 관리자는 바로 그 축제로 보낸다.
  if (!wide && account.festivals.length === 1) {
    const [only] = account.festivals
    return (
      <Navigate
        to={festivalPath(
          only.schoolSlug,
          only.slug,
          role === 'BOOTH_ADMIN' ? '/admin/waiting' : '/admin',
        )}
        replace
      />
    )
  }
  return (
    <Page title="관리자" back="/">
      <div className="page-pad">
        <Card className="flex items-center gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">{account.name || '관리자'} 님</p>
            <p className="mt-1 text-xs font-medium text-[#6b6b6b]">{roleLabels[account.role]}</p>
          </div>
          <button
            className="shrink-0 rounded-full bg-[#1d8a45] px-3.5 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            disabled={action.pending}
            onClick={() => void action.run(logout)}
          >
            로그아웃
          </button>
        </Card>
        <RequestState error={action.error} />
        {role !== 'BOOTH_ADMIN' && (
          <Card className="overflow-hidden">
            {role === 'SUPER_ADMIN' && (
              <Link to="/admin/schools" className={menuRow}>
                학교 관리
                <Asset src={assets['94:255'].imgFrame1597881180} />
              </Link>
            )}
            <Link to="/admin/accounts" className={menuRow}>
              관리자 계정 관리
              <Asset src={assets['94:255'].imgFrame1597881180} />
            </Link>
          </Card>
        )}
        {wide ? (
          <>
            <RequestState
              loading={resource.loading}
              error={resource.error}
              retry={() => void resource.refresh()}
            />
            {resource.data?.schools.map((school) => {
              const festivals = resource
                .data!.festivals.filter((f) => f.school.schoolId === school.schoolId)
                // 공개 축제를 위에, 비공개(보관)를 아래에. 같은 묶음 안에서는 최근 축제부터.
                .sort(
                  (a, b) =>
                    Number(b.isPublic) - Number(a.isPublic) ||
                    new Date(b.startAt).getTime() - new Date(a.startAt).getTime(),
                )
              const editable = canManageSchool(account, school.schoolId)
              return (
                <section key={school.schoolId} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <SectionTitle>{school.name}</SectionTitle>
                    {editable && (
                      <Link
                        to={`/admin/festivals/new?school=${school.schoolId}`}
                        className="text-xs font-bold text-brand-ink underline"
                      >
                        축제 만들기
                      </Link>
                    )}
                  </div>
                  {festivals.length ? (
                    <Card className="overflow-hidden">
                      {festivals.map((festival) => (
                        <FestivalRow
                          key={festival.festivalId}
                          festival={festival}
                          editable={editable}
                        />
                      ))}
                    </Card>
                  ) : (
                    <EmptyState>아직 만든 축제가 없습니다.</EmptyState>
                  )}
                </section>
              )
            })}
            {resource.data && !resource.data.schools.length && (
              <EmptyState>
                {role === 'SUPER_ADMIN'
                  ? '학교를 먼저 등록해 주세요.'
                  : '배정된 학교가 없습니다. 총관리자에게 문의해 주세요.'}
              </EmptyState>
            )}
          </>
        ) : (
          <section className="flex flex-col gap-2">
            <SectionTitle>맡은 축제</SectionTitle>
            {account.festivals.length ? (
              <Card className="overflow-hidden">
                {account.festivals.map((festival) => (
                  <Link
                    key={festival.festivalId}
                    to={festivalPath(
                      festival.schoolSlug,
                      festival.slug,
                      role === 'BOOTH_ADMIN' ? '/admin/waiting' : '/admin',
                    )}
                    className={menuRow}
                  >
                    {festival.name}
                    <Asset src={assets['94:255'].imgFrame1597881180} />
                  </Link>
                ))}
              </Card>
            ) : (
              <EmptyState>배정된 축제가 없습니다. 상위 관리자에게 문의해 주세요.</EmptyState>
            )}
          </section>
        )}
      </div>
    </Page>
  )
}
