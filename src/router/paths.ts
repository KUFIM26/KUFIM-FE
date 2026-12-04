/** 학교 슬러그로 쓸 수 없는 첫 경로 구간. 서버도 같은 목록으로 막는다. */
export const RESERVED_SEGMENTS = ['admin', 'w', 'api', 'ws', 'assets']
export const SLUG_PATTERN = '[a-z0-9]+(-[a-z0-9]+)*'
export const isSlug = (value: string) =>
  value.length >= 2 && value.length <= 40 && new RegExp(`^${SLUG_PATTERN}$`).test(value)

const segments = (pathname: string) => pathname.split('/').filter(Boolean)

/** `/{학교}/{축제}` 아래의 경로인지. 전역 화면(`/`, `/admin`, `/w/…`)과 학교 화면은 아니다. */
export function festivalBaseOf(pathname: string) {
  const [school, festival] = segments(pathname)
  if (!school || !festival || RESERVED_SEGMENTS.includes(school)) return null
  return `/${school}/${festival}`
}
/** 전역 관리(`/admin/…`)와 축제 관리(`/{학교}/{축제}/admin/…`) 화면 */
export function isAdminPath(pathname: string) {
  const parts = segments(pathname)
  return parts[0] === 'admin' || (!!festivalBaseOf(pathname) && parts[2] === 'admin')
}
/** 축제 경로를 뗀 나머지. 축제 밖이면 그대로 돌려준다. */
export function festivalRelative(pathname: string) {
  const base = festivalBaseOf(pathname)
  if (!base) return pathname
  return pathname.slice(base.length).replace(/\/$/, '') || '/'
}
export const festivalPath = (schoolSlug: string, festivalSlug: string, path = '/') =>
  `/${schoolSlug}/${festivalSlug}${path === '/' ? '' : path}`
/** 축제 선택 화면. `/`는 열려 있는 축제가 하나뿐이면 그 축제로 바로 보내므로, 목록을 보려면 이 주소를 쓴다. */
export const ALL_FESTIVALS = '/?all'
