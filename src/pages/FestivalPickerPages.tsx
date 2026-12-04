import { useCallback } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { FestivalSummary, School } from '../apis/type'
import { isNotFound } from '../apis/axios'
import { localized } from '../apis/adapters'
import { periodText, phaseOf } from '../data/festival-phase'
import type { Phase } from '../data/festival-phase'
import { useFestivalApi } from '../hooks/useFestivalApi'
import { useResource } from '../hooks/useResource'
import { NotFoundPage, Page } from '../components/layout'
import { Badge, EmptyState, SectionTitle } from '../components/ui'
import { RequestState } from '../components/RequestState'
import { LanguageToggle } from '../components/LanguageToggle'
import { ALL_FESTIVALS, festivalPath } from '../router/paths'
import { isHexColor, isLightColor } from '../app/theme'

const phaseTone: Record<Phase, 'green' | 'orange' | 'gray'> = {
  ongoing: 'green',
  upcoming: 'orange',
  ended: 'gray',
}

function FestivalCard({ festival }: { festival: FestivalSummary }) {
  const { t } = useTranslation()
  const phase = phaseOf(festival)
  const logo = festival.logoUrl || festival.school.logoUrl
  const slogan = festival.slogan && localized(festival.slogan, festival.sloganEn)
  return (
    <Link
      to={festivalPath(festival.school.slug, festival.slug)}
      className="card block overflow-hidden"
      data-phase={phase}
    >
      {festival.heroImageUrl && (
        <img src={festival.heroImageUrl} alt="" className="h-24 w-full object-cover" />
      )}
      <div className="flex items-center gap-3 p-4">
        {logo ? (
          <img src={logo} alt="" className="size-11 shrink-0 rounded-xl object-cover" />
        ) : (
          <span
            aria-hidden="true"
            className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-base font-bold ${festival.primaryColor && isHexColor(festival.primaryColor) && isLightColor(festival.primaryColor) ? 'text-ink' : 'text-white'}`}
            style={{ background: festival.primaryColor || 'var(--color-brand)' }}
          >
            {localized(festival.school.name, festival.school.nameEn).slice(0, 1)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="min-w-0 truncate text-base font-bold">
              {localized(festival.name, festival.nameEn)}
            </h3>
            <Badge tone={phaseTone[phase]}>{t(`picker.${phase}`)}</Badge>
          </div>
          <p className="mt-1 text-xs font-medium">
            {periodText(festival)}
            {festival.location && (
              <>
                <span className="mx-1.5">|</span>
                {festival.location}
              </>
            )}
          </p>
          {slogan && <p className="mt-1 truncate text-xs text-muted">{slogan}</p>}
        </div>
      </div>
    </Link>
  )
}

/** 학교별로 묶고, 진행 중·예정을 위에, 지난 축제를 아래에 둔다. */
function FestivalSections({
  festivals,
  schoolLinks,
  emptyText,
}: {
  festivals: FestivalSummary[]
  schoolLinks: boolean
  emptyText: string
}) {
  const { t } = useTranslation()
  const current = festivals.filter((f) => phaseOf(f) !== 'ended')
  const past = festivals.filter((f) => phaseOf(f) === 'ended')
  const bySchool = (items: FestivalSummary[]) => {
    const groups = new Map<number, { school: School; items: FestivalSummary[] }>()
    for (const festival of items) {
      const group = groups.get(festival.school.schoolId) ?? { school: festival.school, items: [] }
      group.items.push(festival)
      groups.set(festival.school.schoolId, group)
    }
    return [...groups.values()].sort((a, b) => a.school.name.localeCompare(b.school.name, 'ko'))
  }
  // 진행 중인 축제를 먼저, 그다음 가까운 순서로.
  const order = (items: FestivalSummary[], ended: boolean) =>
    [...items].sort((a, b) =>
      ended
        ? new Date(b.endAt).getTime() - new Date(a.endAt).getTime()
        : new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
    )
  const section = (title: string, items: FestivalSummary[], ended: boolean) =>
    !!items.length && (
      <section className="flex flex-col gap-3" aria-label={title}>
        <SectionTitle>{title}</SectionTitle>
        {bySchool(items).map(({ school, items: group }) => (
          <div key={school.schoolId} className="flex flex-col gap-2">
            {schoolLinks && (
              <Link to={`/${school.slug}`} className="text-sm font-bold text-[#383838]">
                {localized(school.name, school.nameEn)}
              </Link>
            )}
            {order(group, ended).map((festival) => (
              <FestivalCard key={festival.festivalId} festival={festival} />
            ))}
          </div>
        ))}
      </section>
    )
  if (!festivals.length) return <EmptyState>{emptyText}</EmptyState>
  return (
    <>
      {section(t('picker.current'), current, false)}
      {section(t('picker.past'), past, true)}
    </>
  )
}

/**
 * 주소 뒤에 아무것도 없이 들어왔을 때 바로 보낼 축제.
 * 진행 중인 축제가 하나면 그곳으로, 진행 중인 축제가 없고 예정된 축제가 하나면 그곳으로 보낸다.
 * 고를 것이 여럿이거나 지난 축제뿐이면 목록을 보여 준다.
 */
function defaultFestival(festivals: FestivalSummary[]) {
  const ongoing = festivals.filter((f) => phaseOf(f) === 'ongoing')
  if (ongoing.length) return ongoing.length === 1 ? ongoing[0] : null
  const upcoming = festivals.filter((f) => phaseOf(f) === 'upcoming')
  return upcoming.length === 1 ? upcoming[0] : null
}

/** `/` — 열려 있는 축제가 하나면 그 축제로, 아니면 공개된 모든 축제. `/?all`은 항상 목록이다. */
export function FestivalPickerPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const loader = useCallback(async () => (await useFestivalApi.findAll()).data.data, [])
  const resource = useResource(loader)
  const target = !params.has('all') && resource.data ? defaultFestival(resource.data) : null
  if (target) return <Navigate to={festivalPath(target.school.slug, target.slug)} replace />
  return (
    <Page title={t('picker.title')} plain action={<LanguageToggle />}>
      <div className="page-pad">
        <div>
          <h2 className="text-xl font-bold">{t('picker.heading')}</h2>
          <p className="mt-1.5 text-sm text-muted">{t('picker.lead')}</p>
        </div>
        <RequestState
          loading={resource.loading}
          error={resource.error}
          retry={() => void resource.refresh()}
        />
        {resource.data && (
          <FestivalSections festivals={resource.data} schoolLinks emptyText={t('picker.empty')} />
        )}
        <Link to="/admin" className="self-center text-xs text-brand-ink underline">
          {t('picker.adminLogin')}
        </Link>
      </div>
    </Page>
  )
}

/** `/{학교}` — 그 학교의 축제 */
export function SchoolPage() {
  const { schoolSlug = '' } = useParams()
  const { t } = useTranslation()
  const loader = useCallback(async () => {
    try {
      const [school, festivals] = await Promise.all([
        useFestivalApi.school(schoolSlug),
        useFestivalApi.findBySchool(schoolSlug),
      ])
      return { school: school.data.data, festivals: festivals.data.data }
    } catch (e) {
      if (isNotFound(e)) return null
      throw e
    }
  }, [schoolSlug])
  const resource = useResource(loader)
  if (resource.data === null) return <NotFoundPage global />
  const school = resource.data?.school
  const name = school ? localized(school.name, school.nameEn) : ''
  return (
    <Page
      title={school ? t('picker.schoolFestivals', { school: name }) : t('picker.title')}
      back={ALL_FESTIVALS}
      action={<LanguageToggle />}
    >
      <div className="page-pad">
        <RequestState
          loading={resource.loading}
          error={resource.error}
          retry={() => void resource.refresh()}
        />
        {resource.data && (
          <>
            <div className="flex items-center gap-3">
              {school?.logoUrl && (
                <img src={school.logoUrl} alt="" className="size-12 rounded-xl object-cover" />
              )}
              <h2 className="text-xl font-bold">{name}</h2>
            </div>
            <FestivalSections
              festivals={resource.data.festivals}
              schoolLinks={false}
              emptyText={t('picker.schoolEmpty')}
            />
            <Link to={ALL_FESTIVALS} className="self-center text-xs text-brand-ink underline">
              {t('picker.allFestivals')}
            </Link>
          </>
        )}
      </div>
    </Page>
  )
}
