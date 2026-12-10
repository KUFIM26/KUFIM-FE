import type { Account, AdminRole, Festival } from '../apis/type'

type FestivalRef = Pick<Festival, 'festivalId'> & { school: { schoolId: number } }

/** 학교의 축제를 만들고 고치고 지울 수 있는지 */
export const canManageSchool = (account: Account | null, schoolId: number) =>
  !!account &&
  (account.role === 'SUPER_ADMIN' ||
    (account.role === 'SCHOOL_ADMIN' && account.schools.some((s) => s.schoolId === schoolId)))

/** 축제의 콘텐츠(부스·공연·공지·무대·도면 등)를 관리할 수 있는지 */
export const canManageFestival = (account: Account | null, festival: FestivalRef) =>
  canManageSchool(account, festival.school.schoolId) ||
  (account?.role === 'FESTIVAL_ADMIN' &&
    account.festivals.some((f) => f.festivalId === festival.festivalId))

/** 축제 관리 화면에 들어올 수 있는지. 부스 관리자는 자기 부스의 웨이팅만 본다. */
export const canEnterFestivalAdmin = (account: Account | null, festival: FestivalRef) =>
  canManageFestival(account, festival) ||
  (account?.role === 'BOOTH_ADMIN' &&
    account.festivals.some((f) => f.festivalId === festival.festivalId))

/** 내 역할로 만들고 고칠 수 있는 역할. 자기보다 아래 단계만 관리한다. */
export const manageableRoles: Record<AdminRole, AdminRole[]> = {
  SUPER_ADMIN: ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'FESTIVAL_ADMIN', 'BOOTH_ADMIN'],
  SCHOOL_ADMIN: ['FESTIVAL_ADMIN', 'BOOTH_ADMIN'],
  FESTIVAL_ADMIN: ['BOOTH_ADMIN'],
  BOOTH_ADMIN: [],
}

/** 관리자 계정 관리 화면(`/admin/accounts`)에 들어올 수 있는지 */
export const canManageAccounts = (account: Account | null) =>
  !!account && manageableRoles[account.role].length > 0

export const roleLabels = {
  SUPER_ADMIN: '총관리자',
  SCHOOL_ADMIN: '학교 관리자',
  FESTIVAL_ADMIN: '축제 관리자',
  BOOTH_ADMIN: '부스 관리자',
} as const
