import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../app/auth-context'
import { canManageSchool } from '../app/access'
import { isHexColor } from '../app/theme'
import { festivalAdminApi, schoolAdminApi } from '../apis/admin'
import { isNotFound } from '../apis/axios'
import { toSeoulIso, toSeoulLocal } from '../apis/lostItem'
import { FEATURES } from '../apis/type'
import type { AdminFestival, AdminSchool, Feature, FestivalInput } from '../apis/type'
import { useAction, useResource } from '../hooks/useResource'
import { NotFoundPage, Page } from '../components/layout'
import { Badge, Button, Card, ConfirmDialog, SectionTitle } from '../components/ui'
import { Field, ImageField, SaveBar, Select, Switch } from '../components/admin'
import { RequestState } from '../components/RequestState'
import { SLUG_PATTERN, festivalPath, isSlug } from '../router/paths'

const DEFAULT_COLOR = '#116633'
// 확인 창의 버튼 크기. 글자가 길어 너비는 반씩 나눈다.
const dialogButton = '!min-h-10 !flex-1 !px-1 !py-2 !text-base'
const featureLabels: Record<Feature, { name: string; description: string }> = {
  WAITING: { name: 'QR 웨이팅', description: '부스 QR로 대기 등록, 호출 문자' },
  REPORT: { name: '긴급 신고', description: '방문자 신고 접수와 처리 안내' },
  LOST_FOUND: { name: '분실물센터', description: '보관 중인 분실물 목록과 인계' },
  CONGESTION: { name: '무대 혼잡도', description: '무대 구역별 혼잡도 표시' },
  ENGLISH: { name: '영어 화면', description: '방문자 언어 전환과 영어 콘텐츠 입력' },
}

/** `/admin/festivals/new?school=` 와 `/admin/festivals/:festivalId/edit` */
export function AdminFestivalFormPage() {
  const { account } = useAuth()
  const { festivalId } = useParams()
  const [params] = useSearchParams()
  const loader = useCallback(async () => {
    try {
      const [schools, festival] = await Promise.all([
        schoolAdminApi.list(),
        festivalId ? festivalAdminApi.find(Number(festivalId)) : null,
      ])
      return { schools, festival }
    } catch (e) {
      if (isNotFound(e)) return null
      throw e
    }
  }, [festivalId])
  const resource = useResource(loader)
  if (resource.data === null) return <NotFoundPage global />
  if (!resource.data)
    return (
      <Page title="축제" back="/admin">
        <RequestState
          loading={resource.loading}
          error={resource.error}
          retry={() => void resource.refresh()}
        />
      </Page>
    )
  const { festival } = resource.data
  // 축제를 만들고 고칠 수 있는 학교만 고를 수 있다.
  const schools = resource.data.schools.filter((s) => canManageSchool(account, s.schoolId))
  if (festival ? !canManageSchool(account, festival.school.schoolId) : !schools.length)
    return <Navigate to="/admin" replace />
  return (
    <FestivalForm
      key={festival?.festivalId ?? 'new'}
      festival={festival}
      schools={schools}
      initialSchoolId={Number(params.get('school')) || schools[0]?.schoolId}
      reload={resource.refresh}
    />
  )
}

function FestivalForm({
  festival,
  schools,
  initialSchoolId,
  reload,
}: {
  festival: AdminFestival | null
  schools: AdminSchool[]
  initialSchoolId: number
  reload: () => Promise<void>
}) {
  const navigate = useNavigate()
  const action = useAction()
  const [schoolId, setSchoolId] = useState(festival?.school.schoolId ?? initialSchoolId)
  const [form, setForm] = useState({
    name: festival?.name ?? '',
    nameEn: festival?.nameEn ?? '',
    slug: festival?.slug ?? '',
    location: festival?.location ?? '',
    description: festival?.description ?? '',
    startAt: festival ? toSeoulLocal(festival.startAt) : '',
    endAt: festival ? toSeoulLocal(festival.endAt) : '',
    slogan: festival?.slogan ?? '',
    sloganEn: festival?.sloganEn ?? '',
    controlRoomPhone: festival?.controlRoomPhone ?? '',
  })
  const [logoUrl, setLogoUrl] = useState(festival?.logoUrl ?? null)
  const [heroImageUrl, setHeroImageUrl] = useState(festival?.heroImageUrl ?? null)
  const [primaryColor, setPrimaryColor] = useState(festival?.primaryColor ?? null)
  const [features, setFeatures] = useState<Feature[]>(festival?.features ?? FEATURES)
  const [formError, setFormError] = useState('')
  const [dialog, setDialog] = useState<'publish' | 'hide' | 'delete' | null>(null)
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }))
  const school = schools.find((s) => s.schoolId === schoolId) ?? festival?.school
  const slugLocked = !!festival?.everPublished
  const color = primaryColor && isHexColor(primaryColor) ? primaryColor : DEFAULT_COLOR
  const back = () => void navigate('/admin')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!isSlug(form.slug))
      return setFormError('주소는 영문 소문자, 숫자, 하이픈으로 2~40자를 입력해 주세요.')
    if (form.endAt <= form.startAt) return setFormError('종료 일시는 시작 일시보다 늦어야 합니다.')
    setFormError('')
    void action.run(async () => {
      const text = (value: string) => value.trim() || null
      const input: FestivalInput = {
        slug: form.slug,
        name: form.name.trim(),
        nameEn: text(form.nameEn),
        description: text(form.description),
        location: text(form.location),
        startAt: toSeoulIso(form.startAt),
        endAt: toSeoulIso(form.endAt),
        slogan: text(form.slogan),
        sloganEn: text(form.sloganEn),
        controlRoomPhone: text(form.controlRoomPhone),
        logoUrl,
        primaryColor,
        heroImageUrl,
        features,
      }
      if (festival) {
        await festivalAdminApi.update(festival.festivalId, input)
        back()
      } else {
        // 새 축제는 비공개로 만들어진다. 바로 콘텐츠를 채울 수 있게 관리 화면으로 보낸다.
        const created = await festivalAdminApi.create(schoolId, input)
        void navigate(festivalPath(created.school.slug, created.slug, '/admin'))
      }
    })
  }
  const setPublic = (isPublic: boolean) => {
    setDialog(null)
    if (!festival) return
    void action.run(async () => {
      await festivalAdminApi.update(festival.festivalId, { isPublic })
      await reload()
    })
  }
  return (
    <Page title={festival ? '축제 설정' : '축제 만들기'} back="/admin" className="pb-28">
      <form id="festival-form" className="page-pad" onSubmit={submit}>
        {festival && (
          <Card className="flex flex-col gap-3 p-4">
            <div className="flex items-center gap-2">
              <strong className="text-sm">공개 상태</strong>
              <Badge tone={festival.isPublic ? 'green' : 'gray'}>
                {festival.isPublic ? '공개' : '비공개'}
              </Badge>
            </div>
            <p className="text-xs font-medium text-[#6b6b6b]">
              {festival.isPublic
                ? '방문자가 축제 선택 화면과 주소로 이 축제를 볼 수 있습니다.'
                : '관리자만 볼 수 있습니다. 방문자에게는 목록과 주소 모두 보이지 않습니다.'}
            </p>
            <Button
              tone={festival.isPublic ? 'gray' : 'green'}
              className="!min-h-10 !py-2 !text-base"
              disabled={action.pending}
              onClick={() => setDialog(festival.isPublic ? 'hide' : 'publish')}
            >
              {festival.isPublic ? '비공개로 전환(보관)' : '공개하기'}
            </Button>
          </Card>
        )}
        <Field label="학교">
          {festival ? (
            <input className="form-control" disabled value={festival.school.name} />
          ) : (
            <Select required value={schoolId} onChange={(e) => setSchoolId(Number(e.target.value))}>
              {schools.map((s) => (
                <option key={s.schoolId} value={s.schoolId}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="축제 이름">
          <input
            className="form-control"
            required
            maxLength={100}
            value={form.name}
            onChange={(e) => set('name')(e.target.value)}
            placeholder="예: 2027 봄 대동제"
          />
        </Field>
        {features.includes('ENGLISH') && (
          <Field label="영어 이름">
            <input
              className="form-control"
              maxLength={100}
              value={form.nameEn}
              onChange={(e) => set('nameEn')(e.target.value)}
            />
          </Field>
        )}
        <Field
          label="주소"
          hint={
            slugLocked
              ? '공개된 적이 있는 축제는 주소를 바꿀 수 없습니다.'
              : `방문자 주소: /${school?.slug ?? '학교'}/${form.slug || '축제주소'} · 공개한 뒤에는 바꿀 수 없습니다.`
          }
        >
          <input
            className="form-control"
            required
            pattern={SLUG_PATTERN}
            minLength={2}
            maxLength={40}
            disabled={slugLocked}
            value={form.slug}
            onChange={(e) => set('slug')(e.target.value.toLowerCase())}
            placeholder="예: 2027-spring"
          />
        </Field>
        <Field label="시작 일시">
          <input
            className="form-control"
            type="datetime-local"
            required
            value={form.startAt}
            onChange={(e) => set('startAt')(e.target.value)}
          />
        </Field>
        <Field label="종료 일시" hint="종료 일시가 지나면 방문자 화면은 읽기 전용이 됩니다.">
          <input
            className="form-control"
            type="datetime-local"
            required
            value={form.endAt}
            onChange={(e) => set('endAt')(e.target.value)}
          />
        </Field>
        <Field label="장소">
          <input
            className="form-control"
            maxLength={200}
            value={form.location}
            onChange={(e) => set('location')(e.target.value)}
            placeholder="예: 서울캠퍼스 일감호 일대"
          />
        </Field>
        <Field label="소개">
          <textarea
            className="form-control min-h-24 resize-y"
            value={form.description}
            onChange={(e) => set('description')(e.target.value)}
          />
        </Field>
        <Field label="슬로건" hint="홈 화면 상단에 표시됩니다. 비우면 표시하지 않습니다.">
          <input
            className="form-control"
            maxLength={200}
            value={form.slogan}
            onChange={(e) => set('slogan')(e.target.value)}
          />
        </Field>
        {features.includes('ENGLISH') && (
          <Field label="영어 슬로건">
            <input
              className="form-control"
              maxLength={200}
              value={form.sloganEn}
              onChange={(e) => set('sloganEn')(e.target.value)}
            />
          </Field>
        )}
        <Field
          label="상황실 전화번호"
          hint="긴급 신고와 분실물 화면의 전화 버튼에 쓰입니다. 비우면 버튼을 숨깁니다."
        >
          <input
            className="form-control"
            type="tel"
            inputMode="tel"
            maxLength={20}
            pattern="[0-9+\-]{0,20}"
            value={form.controlRoomPhone}
            onChange={(e) => set('controlRoomPhone')(e.target.value)}
            placeholder="예: 02-450-3990"
          />
        </Field>
        <ImageField
          label="축제 로고"
          hint="비우면 학교 로고를 씁니다."
          value={logoUrl}
          onChange={setLogoUrl}
        />
        <ImageField
          label="대표 이미지"
          hint="축제 선택 화면의 카드와 홈 화면 상단 배경에 쓰입니다."
          value={heroImageUrl}
          onChange={setHeroImageUrl}
          wide
        />
        <div className="form-field">
          <SectionTitle>주색</SectionTitle>
          <Card className="flex items-center gap-3 p-3">
            {/* 색 고르기 창은 브라우저 것을 쓰고, 보이는 견본은 로고 칸과 같은 모양으로 둔다. */}
            <label
              className="relative size-10 shrink-0 cursor-pointer rounded-xl focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand"
              style={{ background: color }}
            >
              <input
                type="color"
                aria-label="주색"
                className="absolute inset-0 size-full cursor-pointer opacity-0"
                value={color}
                onChange={(e) => setPrimaryColor(e.target.value)}
              />
            </label>
            <span className="flex-1 text-sm font-medium">
              {primaryColor ?? `기본 녹색 (${DEFAULT_COLOR})`}
            </span>
            {primaryColor && (
              <button
                type="button"
                className="text-xs font-bold text-brand-ink underline"
                onClick={() => setPrimaryColor(null)}
              >
                기본값으로
              </button>
            )}
          </Card>
          <span className="text-xs font-medium text-[#6b6b6b]">
            버튼, 강조 글자, 선택 표시에 쓰입니다. 흰 글자가 잘 보이는 진한 색을 고르세요.
          </span>
        </div>
        <fieldset className="form-field">
          <legend className="mb-2">
            <SectionTitle>사용 기능</SectionTitle>
          </legend>
          <Card className="overflow-hidden">
            {FEATURES.map((feature) => (
              <label
                key={feature}
                className="flex cursor-pointer items-center justify-between gap-3 border-b border-[#eee] px-4 py-3 last:border-0"
              >
                <span>
                  <strong className="block text-sm">{featureLabels[feature].name}</strong>
                  <span className="mt-1 block text-[11px] font-medium text-[#6b6b6b]">
                    {featureLabels[feature].description}
                  </span>
                </span>
                <Switch
                  aria-label={featureLabels[feature].name}
                  checked={features.includes(feature)}
                  onChange={(e) =>
                    setFeatures((current) =>
                      e.target.checked
                        ? FEATURES.filter((f) => f === feature || current.includes(f))
                        : current.filter((f) => f !== feature),
                    )
                  }
                />
              </label>
            ))}
          </Card>
          <span className="text-xs font-medium text-[#6b6b6b]">
            끈 기능은 방문자와 관리자 메뉴에서 모두 사라집니다. 이미 쌓인 기록은 지워지지 않습니다.
          </span>
        </fieldset>
        {festival && (
          <Button
            tone="red"
            className="!bg-[#ffa3a3] !text-[#3b0500]"
            disabled={action.pending}
            onClick={() => setDialog('delete')}
          >
            축제 삭제하기
          </Button>
        )}
        {formError && (
          <p role="alert" className="text-sm text-danger">
            {formError}
          </p>
        )}
      </form>
      <RequestState error={action.error} />
      <SaveBar form="festival-form" pending={action.pending} cancel={back} />
      {festival && (
        <>
          <ConfirmDialog
            open={dialog === 'publish'}
            admin
            title="축제 공개"
            confirmLabel="공개하기"
            cancelLabel="취소"
            onClose={() => setDialog(null)}
            onConfirm={() => setPublic(true)}
          >
            '{festival.name}'을(를) 방문자에게 공개할까요?
            {!festival.everPublished && (
              <>
                <br />한 번 공개하면 주소(/{festival.school.slug}/{festival.slug})를 바꿀 수
                없습니다.
              </>
            )}
          </ConfirmDialog>
          <ConfirmDialog
            open={dialog === 'hide'}
            admin
            title="비공개로 전환"
            confirmLabel="비공개로 전환"
            cancelLabel="취소"
            onClose={() => setDialog(null)}
            onConfirm={() => setPublic(false)}
          >
            방문자에게 더 이상 보이지 않습니다.
            <br />
            데이터는 그대로 남고 언제든 다시 공개할 수 있습니다.
          </ConfirmDialog>
          {festival.realFestival ? (
            <RealFestivalDeleteDialog
              open={dialog === 'delete'}
              festival={festival}
              onClose={() => setDialog(null)}
              onArchive={() => setPublic(false)}
              onDelete={(confirmName) => {
                setDialog(null)
                void action.run(async () => {
                  await festivalAdminApi.remove(festival.festivalId, confirmName)
                  back()
                })
              }}
            />
          ) : (
            <ConfirmDialog
              open={dialog === 'delete'}
              admin
              title="축제 삭제"
              confirmLabel="삭제하기"
              cancelLabel="취소"
              onClose={() => setDialog(null)}
              onConfirm={() => {
                setDialog(null)
                void action.run(async () => {
                  await festivalAdminApi.remove(festival.festivalId)
                  back()
                })
              }}
            >
              '{festival.name}'을(를) 삭제할까요?
              <br />
              부스, 공연, 공지, 지도, 신고, 습득물이 함께 지워지며 되돌릴 수 없습니다.
            </ConfirmDialog>
          )}
        </>
      )}
    </Page>
  )
}

/**
 * 공개된 적이 있거나 방문자 기록이 있는 축제의 삭제 팝업.
 * 보관(비공개 전환)을 먼저 권하고, 그래도 지우려면 축제 이름을 직접 입력하게 한다.
 */
function RealFestivalDeleteDialog({
  open,
  festival,
  onClose,
  onArchive,
  onDelete,
}: {
  open: boolean
  festival: AdminFestival
  onClose: () => void
  onArchive: () => void
  onDelete: (confirmName: string) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [deleting, setDeleting] = useState(false)
  const [typed, setTyped] = useState('')
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal()
    else if (!open) ref.current?.close()
  }, [open])
  // 닫힐 때마다 입력을 비워, 다시 열면 항상 보관 권유부터 보이게 한다.
  const reset = () => {
    setDeleting(false)
    setTyped('')
  }
  const close = () => {
    reset()
    onClose()
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="confirm-dialog lost-dialog"
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <h2 id={titleId} className="text-center text-xl font-bold">
        실제로 운영된 축제입니다
      </h2>
      <div className="my-3 text-center text-sm">
        '{festival.name}'에는 공개 이력이나 방문자 기록(웨이팅, 신고)이 있습니다.
        <br />
        이 축제의 부스·공연·공지·지도·신고·습득물이 모두 지워집니다.
        <br />
        <strong>
          웨이팅의 전화번호·학번과 신고의 전화번호도 함께 지워지고 되돌릴 수 없습니다.
        </strong>
        <br />
        <strong>
          {festival.isPublic
            ? '삭제 대신 비공개로 보관하는 것을 권합니다.'
            : '이미 비공개로 보관 중입니다. 그대로 두는 것을 권합니다.'}
        </strong>
      </div>
      {deleting && (
        <label className="mb-3 flex flex-col gap-2 text-left text-xs font-medium">
          지우려면 축제 이름을 그대로 입력해 주세요.
          <input
            className="form-control report-control"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={festival.name}
          />
        </label>
      )}
      <div className="flex justify-center gap-3">
        {deleting ? (
          <Button
            tone="red"
            className={`${dialogButton} !bg-[#ffa3a3] !text-[#3b0500]`}
            disabled={typed.trim() !== festival.name}
            onClick={() => {
              const name = typed.trim()
              reset()
              onDelete(name)
            }}
          >
            영구 삭제
          </Button>
        ) : (
          <Button
            tone="red"
            className={`${dialogButton} !bg-[#ffa3a3] !text-[#3b0500]`}
            onClick={() => setDeleting(true)}
          >
            그래도 삭제하기
          </Button>
        )}
        {festival.isPublic ? (
          <Button
            tone="blue"
            className={dialogButton}
            onClick={() => {
              reset()
              onArchive()
            }}
          >
            비공개로 보관하기
          </Button>
        ) : (
          <Button tone="blue" className={dialogButton} onClick={close}>
            보관 상태로 두기
          </Button>
        )}
      </div>
      {festival.isPublic && (
        <button type="button" className="mx-auto mt-3 block text-xs underline" onClick={close}>
          취소
        </button>
      )}
    </dialog>
  )
}
