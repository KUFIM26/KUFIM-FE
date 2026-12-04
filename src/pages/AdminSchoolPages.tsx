import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../app/auth-context'
import { festivalAdminApi, schoolAdminApi } from '../apis/admin'
import type { AdminFestival, AdminSchool } from '../apis/type'
import { useAction, useResource } from '../hooks/useResource'
import { NotFoundPage, Page } from '../components/layout'
import { Button, Card, ConfirmDialog, EmptyState } from '../components/ui'
import { Field, ImageField, SaveBar } from '../components/admin'
import { RequestState } from '../components/RequestState'
import { RESERVED_SEGMENTS, SLUG_PATTERN, isSlug } from '../router/paths'

/** `/admin/schools` — 총관리자만 */
export function AdminSchoolListPage() {
  const { account } = useAuth()
  const resource = useResource(schoolAdminApi.list)
  if (account?.role !== 'SUPER_ADMIN') return <Navigate to="/admin" replace />
  return (
    <Page title="학교 관리" back="/admin" className="pb-28">
      <div className="page-pad">
        <RequestState
          loading={resource.loading}
          error={resource.error}
          retry={() => void resource.refresh()}
        />
        {!!resource.data?.length && (
          <Card className="overflow-hidden">
            {resource.data.map((school) => (
              <Link
                key={school.schoolId}
                to={`/admin/schools/${school.schoolId}/edit`}
                className="flex items-center gap-3 border-b border-[#eee] p-4 last:border-0"
              >
                {school.logoUrl ? (
                  <img src={school.logoUrl} alt="" className="size-10 rounded-xl object-cover" />
                ) : (
                  <span className="size-10 rounded-xl bg-[#f3f3f3]" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-base">{school.name}</strong>
                  <span className="mt-1 block text-xs font-medium text-[#6b6b6b]">
                    /{school.slug} · 축제 {school.festivalCount}개
                  </span>
                </span>
              </Link>
            ))}
          </Card>
        )}
        {resource.data && !resource.data.length && <EmptyState>등록된 학교가 없습니다.</EmptyState>}
        <Link to="/admin/schools/new" className="primary-button green-gradient">
          학교 추가하기
        </Link>
      </div>
    </Page>
  )
}

export function AdminSchoolFormPage() {
  const { account } = useAuth()
  const { schoolId } = useParams()
  const loader = useCallback(async () => {
    if (!schoolId) return { school: null, festivals: [] }
    const [schools, festivals] = await Promise.all([
      schoolAdminApi.list(),
      festivalAdminApi.list(Number(schoolId)),
    ])
    return { school: schools.find((s) => s.schoolId === Number(schoolId)), festivals }
  }, [schoolId])
  const resource = useResource(loader)
  if (account?.role !== 'SUPER_ADMIN') return <Navigate to="/admin" replace />
  if (!resource.data)
    return (
      <Page title="학교" back="/admin/schools">
        <RequestState
          loading={resource.loading}
          error={resource.error}
          retry={() => void resource.refresh()}
        />
      </Page>
    )
  if (resource.data.school === undefined) return <NotFoundPage global />
  return <SchoolForm school={resource.data.school} festivals={resource.data.festivals} />
}

function SchoolForm({
  school,
  festivals,
}: {
  school: AdminSchool | null
  festivals: AdminFestival[]
}) {
  const navigate = useNavigate()
  const action = useAction()
  const [name, setName] = useState(school?.name ?? '')
  const [nameEn, setNameEn] = useState(school?.nameEn ?? '')
  const [slug, setSlug] = useState(school?.slug ?? '')
  const [logoUrl, setLogoUrl] = useState(school?.logoUrl ?? null)
  const [slugError, setSlugError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const back = () => void navigate('/admin/schools')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!isSlug(slug)) return setSlugError('영문 소문자, 숫자, 하이픈으로 2~40자를 입력해 주세요.')
    if (RESERVED_SEGMENTS.includes(slug)) return setSlugError('사용할 수 없는 주소입니다.')
    setSlugError('')
    void action.run(async () => {
      const input = { name: name.trim(), nameEn: nameEn.trim() || null, slug, logoUrl }
      if (school) await schoolAdminApi.update(school.schoolId, input)
      else await schoolAdminApi.create(input)
      back()
    })
  }
  return (
    <Page title={school ? '학교 수정' : '학교 추가'} back="/admin/schools" className="pb-28">
      <form id="school-form" className="page-pad" onSubmit={submit}>
        <Field label="학교 이름">
          <input
            className="form-control"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 건국대학교"
          />
        </Field>
        <Field label="영어 이름">
          <input
            className="form-control"
            maxLength={100}
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="예: Konkuk University"
          />
        </Field>
        <Field
          label="주소"
          hint={
            school?.slugLocked
              ? '공개된 축제가 있어 주소를 바꿀 수 없습니다.'
              : `방문자 주소가 /${slug || '학교주소'}/축제주소 가 됩니다. 축제를 공개하면 바꿀 수 없습니다.`
          }
        >
          <input
            className="form-control"
            required
            pattern={SLUG_PATTERN}
            minLength={2}
            maxLength={40}
            disabled={school?.slugLocked}
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
            placeholder="예: konkuk"
          />
        </Field>
        {slugError && (
          <p role="alert" className="text-sm text-danger">
            {slugError}
          </p>
        )}
        <ImageField label="학교 로고" value={logoUrl} onChange={setLogoUrl} />
        {school && (
          <Button
            tone="red"
            className="!bg-[#ffa3a3] !text-[#3b0500]"
            disabled={action.pending}
            onClick={() => setConfirmDelete(true)}
          >
            학교 삭제하기
          </Button>
        )}
      </form>
      <RequestState error={action.error} />
      <SaveBar form="school-form" pending={action.pending} cancel={back} />
      {school &&
        (festivals.length ? (
          // 축제가 남아 있으면 지울 수 없다. 무엇을 먼저 정리해야 하는지 보여준다.
          <ConfirmDialog
            open={confirmDelete}
            admin
            title="삭제할 수 없습니다"
            confirmLabel="축제 목록으로"
            cancelLabel="닫기"
            onClose={() => setConfirmDelete(false)}
            onConfirm={() => void navigate('/admin')}
          >
            이 학교에 축제 {festivals.length}개가 남아 있습니다.
            <br />
            축제를 먼저 삭제해야 학교를 삭제할 수 있습니다.
            <span className="mt-2 block text-left text-xs">
              {festivals.map((f) => (
                <span key={f.festivalId} className="block">
                  · {f.name} ({f.isPublic ? '공개' : '비공개'})
                </span>
              ))}
            </span>
          </ConfirmDialog>
        ) : (
          <ConfirmDialog
            open={confirmDelete}
            admin
            title="학교 삭제"
            confirmLabel="삭제하기"
            cancelLabel="취소"
            onClose={() => setConfirmDelete(false)}
            onConfirm={() => {
              setConfirmDelete(false)
              void action.run(async () => {
                await schoolAdminApi.remove(school.schoolId)
                back()
              })
            }}
          >
            '{school.name}'을(를) 삭제할까요?
            <br />
            삭제한 내용은 되돌릴 수 없습니다.
          </ConfirmDialog>
        ))}
    </Page>
  )
}
