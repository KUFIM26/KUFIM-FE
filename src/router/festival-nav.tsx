import {
  Link as RouterLink,
  NavLink as RouterNavLink,
  Navigate as RouterNavigate,
} from 'react-router-dom'
import type { LinkProps, NavLinkProps, NavigateProps } from 'react-router-dom'
import { useResolve } from './festival-path'

// 축제 안의 경로로 이동하는 컴포넌트. 규칙은 festival-path.ts 참고.
export function Link({ to, ...props }: LinkProps) {
  return <RouterLink to={useResolve()(to)} {...props} />
}
export function NavLink({ to, ...props }: NavLinkProps) {
  return <RouterNavLink to={useResolve()(to)} {...props} />
}
export function Navigate({ to, ...props }: NavigateProps) {
  return <RouterNavigate to={useResolve()(to)} {...props} />
}
