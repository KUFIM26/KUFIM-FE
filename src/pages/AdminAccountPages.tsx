import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../app/auth-context'
import { roleLabels } from '../app/access'
import { accountAdminApi, festivalAdminApi, schoolAdminApi } from '../apis/admin'
import type {
  AdminAccountView,
  AdminFestival,
  AdminRole,
  AdminSchool,
  BoothDto,
} from '../apis/type'
import { useBoothApi } from '../hooks/useBoothApi'
import { useAction, useResource } from '../hooks/useResource'
import { NotFoundPage, Page } from '../components/layout'
import { Card, EmptyState, SectionTitle } from '../components/ui'
import { Badge, Field, SaveBar } from '../components/admin'
import { RequestState } from '../components/RequestState'

const PASSWORD_MIN = 12
/** 내 역할로 만들고 고칠 수 있는 역할. 자기보다 아래 단계만 관리한다. */
const manageableRoles: Record<AdminRole, AdminRole[]> = {
  SUPER_ADMIN: ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'FESTIVAL_ADMIN', 'BOOTH_ADMIN'],
  SCHOOL_ADMIN: ['FESTIVAL_ADMIN', 'BOOTH_ADMIN'],
  FESTIVAL_ADMIN: ['BOOTH_ADMIN'],
  BOOTH_ADMIN: [],
}

/** 계정이 맡은 범위를 한 줄로 */
function scopeText(account: AdminAccountView, schools: AdminSchool[], festivals: AdminFestival[]) {
  if (account.role === 'SUPER_ADMIN') return '전체'
  if (account.role === 'SCHOOL_ADMIN')
    return (
      schools
        .filter((s) => account.managedSchoolIds.includes(s.schoolId))
        .map((s) => s.name)
        .join(', ') || '배정된 학교 없음'
    )
  if (account.role === 'FESTIVAL_ADMIN')
    return (
      festivals
        .filter((f) => account.managedFestivalIds.includes(f.festivalId))
        .map((f) => f.name)
        .join(', ') || '배정된 축제 없음'
    )
  return account.managedBoothIds.length
    ? `부스 ${account.managedBoothIds.length}개`
    : '배정된 부스 없음'
}

function useAccountData() {
  const loader = useCallback(async () => {
    const [accounts, schools, festivals] = await Promise.all([
      accountAdminApi.list(),
      schoolAdminApi.list(),
      festivalAdminApi.list(),
    ])
    return { accounts, schools, festivals }
  }, [])
  return useResource(loader)
}

/** `/admin/accounts` */
export function AdminAccountListPage() {
  const { account } = useAuth()
  const resource = useAccountData()
  if (!account || !manageableRoles[account.role].length) return <Navigate to="/admin" replace />
  const data = resource.data
  return (
    <Page title="관리자 계정 관리" back="/admin" className="pb-28">
      <div className="page-pad">
        <RequestState
          loading={resource.loading}
          error={resource.error}
          retry={() => void resource.refresh()}
        />
        {data &&
          manageableRoles[account.role].map((role) => {
            const items = data.accounts.filter((a) => a.role === role)
            if (!items.length) return null
            return (
              <section key={role} className="flex flex-col gap-2">
                <SectionTitle>{roleLabels[role]}</SectionTitle>
                <Card className="overflow-hidden">
                  {items.map((item) => (
                    <Link
                      key={item.accountId}
                      to={`/admin/accounts/${item.accountId}/edit`}
                      className="block border-b border-[#eee] p-4 last:border-0"
                    >
                      <span className="flex items-center gap-1.5">
                        <strong className="min-w-0 truncate text-base">{item.name}</strong>
                        {!item.active && <Badge tone="gray">사용 중지</Badge>}
                      </span>
                      <span className="mt-1 block text-xs font-medium text-[#6b6b6b]">
                        {item.loginId} · {scopeText(item, data.schools, data.festivals)}
                      </span>
                    </Link>
                  ))}
                </Card>
              </section>
            )
          })}
        {data && !data.accounts.length && <EmptyState>등록된 계정이 없습니다.</EmptyState>}
        <Link to="/admin/accounts/new" className="primary-button green-gradient">
          계정 추가하기
        </Link>
      </div>
    </Page>
  )
}

export function AdminAccountFormPage() {
  const { account } = useAuth()
  const { accountId } = useParams()
  const resource = useAccountData()
  if (!account || !manageableRoles[account.role].length) return <Navigate to="/admin" replace />
  if (!resource.data)
    return (
      <Page title="관리자 계정" back="/admin/accounts">
        <RequestState
          loading={resource.loading}
          error={resource.error}
          retry={() => void resource.refresh()}
        />
      </Page>
    )
  const item = accountId
    ? resource.data.accounts.find((a) => a.accountId === Number(accountId))
    : null
  if (item === undefined) return <NotFoundPage global />
  return (
    <AccountForm
      key={item?.accountId ?? 'new'}
      item={item}
      roles={manageableRoles[account.role]}
      schools={resource.data.schools}
      festivals={resource.data.festivals}
      self={item?.accountId === account.accountId}
    />
  )
}

function CheckList<T>({
  items,
  id,
  label,
  selected,
  onChange,
  empty,
}: {
  items: T[]
  id: (item: T) => number
  label: (item: T) => string
  selected: number[]
  onChange: (ids: number[]) => void
  empty: string
}) {
  if (!items.length) return <EmptyState>{empty}</EmptyState>
  return (
    <Card className="max-h-64 overflow-y-auto">
      {items.map((item) => (
        <label
          key={id(item)}
          className="flex items-center gap-3 border-b border-[#eee] px-4 py-3 text-sm font-medium last:border-0"
        >
          <input
            type="checkbox"
            className="size-5 accent-[var(--color-brand)]"
            checked={selected.includes(id(item))}
            onChange={(e) =>
              onChange(
                e.target.checked
                  ? [...selected, id(item)]
                  : selected.filter((value) => value !== id(item)),
              )
            }
          />
          {label(item)}
        </label>
      ))}
    </Card>
  )
}

function AccountForm({
  item,
  roles,
  schools,
  festivals,
  self,
}: {
  item: AdminAccountView | null
  roles: AdminRole[]
  schools: AdminSchool[]
  festivals: AdminFestival[]
  self: boolean
}) {
  const navigate = useNavigate()
  const action = useAction()
  const [loginId, setLoginId] = useState(item?.loginId ?? '')
  const [name, setName] = useState(item?.name ?? '')
  const [role, setRole] = useState<AdminRole>(item?.role ?? roles[roles.length - 1])
  const [password, setPassword] = useState('')
  const [active, setActive] = useState(item?.active ?? true)
  const [schoolIds, setSchoolIds] = useState(item?.managedSchoolIds ?? [])
  const [festivalIds, setFestivalIds] = useState(item?.managedFestivalIds ?? [])
  const [boothIds, setBoothIds] = useState(item?.managedBoothIds ?? [])
  // 부스는 축제를 고른 뒤 그 축제의 부스에서 고른다. 다른 축제에서 고른 부스는 그대로 남는다.
  const [boothFestivalId, setBoothFestivalId] = useState(festivals[0]?.festivalId ?? 0)
  const [formError, setFormError] = useState('')
  const boothLoader = useCallback(
    async (): Promise<BoothDto[]> =>
      role === 'BOOTH_ADMIN' && boothFestivalId
        ? (await useBoothApi.adminFindAll(boothFestivalId)).data.data
        : [],
    [role, boothFestivalId],
  )
  const booths = useResource(boothLoader)
  const back = () => void navigate('/admin/accounts')
  const festivalLabel = (f: AdminFestival) => `${f.school.name} · ${f.name}`

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if ((!item || password) && password.length < PASSWORD_MIN)
      return setFormError(`비밀번호는 ${PASSWORD_MIN}자 이상이어야 합니다.`)
    if (role === 'SCHOOL_ADMIN' && !schoolIds.length)
      return setFormError('맡을 학교를 하나 이상 골라 주세요.')
    if (role === 'FESTIVAL_ADMIN' && !festivalIds.length)
      return setFormError('맡을 축제를 하나 이상 골라 주세요.')
    if (role === 'BOOTH_ADMIN' && !boothIds.length)
      return setFormError('맡을 부스를 하나 이상 골라 주세요.')
    setFormError('')
    void action.run(async () => {
      // 역할에 맞는 배정만 보낸다. 역할을 바꾸면 이전 역할의 배정은 비운다.
      const scope = {
        role,
        managedSchoolIds: role === 'SCHOOL_ADMIN' ? schoolIds : [],
        managedFestivalIds: role === 'FESTIVAL_ADMIN' ? festivalIds : [],
        managedBoothIds: role === 'BOOTH_ADMIN' ? boothIds : [],
      }
      if (item) {
        await accountAdminApi.update(item.accountId, { name: name.trim(), active, ...scope })
        if (password) await accountAdminApi.resetPassword(item.accountId, password)
      } else {
        await accountAdminApi.create({
          loginId: loginId.trim(),
          name: name.trim(),
          password,
          ...scope,
        })
      }
      back()
    })
  }
  return (
    <Page title={item ? '계정 수정' : '계정 추가'} back="/admin/accounts" className="pb-28">
      <form id="account-form" className="page-pad" onSubmit={submit}>
        <Field label="아이디">
          <input
            className="form-control"
            required
            autoComplete="off"
            maxLength={50}
            disabled={!!item}
            value={loginId}
            onChange={(e) => setLoginId(e.target.value)}
          />
        </Field>
        <Field label="이름">
          <input
            className="form-control"
            required
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 축제기획단 홍길동"
          />
        </Field>
        <Field
          label={item ? '새 비밀번호' : '비밀번호'}
          hint={
            item
              ? `바꿀 때만 입력하세요. ${PASSWORD_MIN}자 이상.`
              : `${PASSWORD_MIN}자 이상. 담당자에게 직접 전달해 주세요.`
          }
        >
          <input
            className="form-control"
            type="password"
            autoComplete="new-password"
            required={!item}
            minLength={PASSWORD_MIN}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field label="역할" hint={self ? '자기 계정의 역할은 바꿀 수 없습니다.' : undefined}>
          <select
            className="form-control"
            disabled={self}
            value={role}
            onChange={(e) => setRole(e.target.value as AdminRole)}
          >
            {roles.map((value) => (
              <option key={value} value={value}>
                {roleLabels[value]}
              </option>
            ))}
          </select>
        </Field>
        {role === 'SCHOOL_ADMIN' && (
          <div className="form-field">
            <SectionTitle>맡을 학교</SectionTitle>
            <CheckList
              items={schools}
              id={(s) => s.schoolId}
              label={(s) => s.name}
              selected={schoolIds}
              onChange={setSchoolIds}
              empty="등록된 학교가 없습니다."
            />
          </div>
        )}
        {role === 'FESTIVAL_ADMIN' && (
          <div className="form-field">
            <SectionTitle>맡을 축제</SectionTitle>
            <CheckList
              items={festivals}
              id={(f) => f.festivalId}
              label={festivalLabel}
              selected={festivalIds}
              onChange={setFestivalIds}
              empty="등록된 축제가 없습니다."
            />
          </div>
        )}
        {role === 'BOOTH_ADMIN' && (
          <div className="form-field">
            <SectionTitle>맡을 부스</SectionTitle>
            <select
              className="form-control"
              aria-label="부스를 고를 축제"
              value={boothFestivalId}
              onChange={(e) => setBoothFestivalId(Number(e.target.value))}
            >
              {festivals.map((f) => (
                <option key={f.festivalId} value={f.festivalId}>
                  {festivalLabel(f)}
                </option>
              ))}
            </select>
            <RequestState
              loading={booths.loading}
              error={booths.error}
              retry={() => void booths.refresh()}
            />
            {booths.data && (
              <CheckList
                items={booths.data}
                id={(b) => b.boothId}
                label={(b) => b.name}
                selected={boothIds}
                onChange={setBoothIds}
                empty="이 축제에 등록된 부스가 없습니다."
              />
            )}
            <span className="text-xs font-medium text-[#6b6b6b]">
              고른 부스 {boothIds.length}개
            </span>
          </div>
        )}
        {item && !self && (
          <Card className="flex items-center justify-between gap-3 p-4">
            <span>
              <strong className="block text-sm">계정 사용</strong>
              <span className="text-xs font-medium text-[#6b6b6b]">
                끄면 로그인할 수 없고, 로그인 중이면 바로 로그아웃됩니다.
              </span>
            </span>
            <input
              type="checkbox"
              aria-label="계정 사용"
              className="size-5 shrink-0 accent-[var(--color-brand)]"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
          </Card>
        )}
        {formError && (
          <p role="alert" className="text-sm text-danger">
            {formError}
          </p>
        )}
      </form>
      <RequestState error={action.error} />
      <SaveBar form="account-form" pending={action.pending} cancel={back} />
    </Page>
  )
}
