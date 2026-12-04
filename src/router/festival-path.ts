import { useCallback } from 'react'
import { useNavigate as useRouterNavigate, useParams } from 'react-router-dom'
import type { NavigateOptions, To } from 'react-router-dom'
import { festivalPath } from './paths'

// 축제 화면(`/{학교}/{축제}/…`)에서 쓰는 이동 도구.
// 여기서 `/`로 시작하는 문자열 경로는 "지금 보고 있는 축제 안"의 경로다.
// 예) `/booths` → `/konkuk/2026-fall/booths`
// 축제 밖(`/`, `/admin`, 다른 축제)으로 나갈 때는 react-router-dom의 것을 직접 쓴다.
// 축제 밖 화면에서 불리면 경로를 바꾸지 않는다.
// 컴포넌트(Link, NavLink, Navigate)는 festival-nav.tsx에 있다.

export function useFestivalPath() {
  const { schoolSlug, festivalSlug } = useParams()
  return useCallback(
    (path: string) =>
      schoolSlug && festivalSlug && path.startsWith('/')
        ? festivalPath(schoolSlug, festivalSlug, path)
        : path,
    [schoolSlug, festivalSlug],
  )
}
export function useResolve() {
  const path = useFestivalPath()
  return useCallback((to: To): To => (typeof to === 'string' ? path(to) : to), [path])
}
export function useNavigate() {
  const navigate = useRouterNavigate()
  const resolve = useResolve()
  return useCallback(
    (to: To | number, options?: NavigateOptions) => {
      if (typeof to === 'number') void navigate(to)
      else void navigate(resolve(to), options)
    },
    [navigate, resolve],
  )
}
