import { useEffect, useState } from 'react'
import { Navigate as RouterNavigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Navigate } from '../router/festival-nav'
import { festivalRelative } from '../router/paths'
import { useAuth } from '../app/auth-context'
import { FestivalProvider } from '../app/FestivalProvider'
import { useFestivalIdentity } from '../app/festival-context'
import { canEnterFestivalAdmin } from '../app/access'
import { Page } from '../components/layout'
import { Button } from '../components/ui'
import { RequestState } from '../components/RequestState'
import { useAction } from '../hooks/useResource'

const loginPath = (location: { pathname: string; search: string }) =>
  `/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`
/** 로그인 뒤 돌아갈 곳. 바깥 주소로 보내는 값은 버린다. */
const safeNext = (search: string) => {
  const next = new URLSearchParams(search).get('next')
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/admin'
}

/** 전역 관리 화면(`/admin/…`). 로그인만 확인하고, 역할별 범위는 각 화면이 정한다. */
export function GlobalAdminGuard() {
  const { account, loading, error, ensure, refresh } = useAuth()
  const location = useLocation()
  useEffect(ensure, [ensure])
  if (loading || error)
    return <RequestState loading={loading} error={error} retry={() => void refresh()} />
  if (!account) return <RouterNavigate to={loginPath(location)} replace />
  return <Outlet />
}

/** 축제 관리 화면(`/{학교}/{축제}/admin/…`). 이 축제에 권한이 있는 계정만 들어온다. */
export function AdminGuard() {
  const { account, loading, error, ensure, refresh } = useAuth()
  const { festival } = useFestivalIdentity()
  const location = useLocation()
  useEffect(ensure, [ensure])
  if (loading || error)
    return <RequestState loading={loading} error={error} retry={() => void refresh()} />
  if (!account) return <RouterNavigate to={loginPath(location)} replace />
  // 다른 축제의 관리자는 자기가 관리하는 곳으로 돌려보낸다.
  if (!canEnterFestivalAdmin(account, festival)) return <RouterNavigate to="/admin" replace />
  const path = festivalRelative(location.pathname)
  if (account.role === 'BOOTH_ADMIN' && path !== '/admin' && !path.startsWith('/admin/waiting'))
    return <Navigate to="/admin/waiting" replace />
  return (
    <FestivalProvider key={account.accountId} admin>
      <Outlet />
    </FestivalProvider>
  )
}
export function LoginPage() {
  const auth = useAuth()
  const { ensure } = auth
  useEffect(ensure, [ensure])
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const action = useAction()
  const navigate = useNavigate()
  const next = safeNext(useLocation().search)
  if (auth.account) return <RouterNavigate to={next} replace />
  return (
    <Page title="관리자 로그인" back="/">
      <form
        className="page-pad"
        onSubmit={(e) => {
          e.preventDefault()
          void action.run(async () => {
            await auth.login(loginId, password)
            void navigate(next, { replace: true })
          })
        }}
      >
        <label className="form-field">
          아이디
          <input
            autoComplete="username"
            className="form-control"
            required
            value={loginId}
            onChange={(e) => setLoginId(e.target.value)}
          />
        </label>
        <label className="form-field">
          비밀번호
          <input
            autoComplete="current-password"
            className="form-control"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <RequestState error={action.error} />
        <Button type="submit" disabled={action.pending}>
          {action.pending ? '로그인 중…' : '로그인'}
        </Button>
      </form>
    </Page>
  )
}
