import api from './axios'
import type {
  AccountChange,
  AccountCreate,
  AdminAccountView,
  AdminFestival,
  AdminSchool,
  AdminStage,
  ApiResponse,
  FestivalInput,
  Floorplan,
  FloorplanInput,
  SchoolInput,
  StageInput,
  UploadedImage,
} from './type'
import type { CongestionZone } from '../hooks/useCongestionApi'

// 학교·축제·계정·무대·도면 관리. 계약: docs/backend-request-multi-festival.md
async function unwrap<T>(request: Promise<{ data: ApiResponse<T> }>) {
  return (await request).data.data
}

export const IMAGE_MAX_BYTES = 10 * 1024 * 1024
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']

export const schoolAdminApi = {
  list: () => unwrap(api.get<ApiResponse<AdminSchool[]>>('/admin/schools')),
  create: (input: SchoolInput) =>
    unwrap(api.post<ApiResponse<AdminSchool>>('/admin/schools', input)),
  update: (schoolId: number, input: Partial<SchoolInput>) =>
    unwrap(api.patch<ApiResponse<AdminSchool>>(`/admin/schools/${schoolId}`, input)),
  remove: async (schoolId: number) => {
    await api.delete<void>(`/admin/schools/${schoolId}`)
  },
}

export const festivalAdminApi = {
  list: (schoolId?: number) =>
    unwrap(api.get<ApiResponse<AdminFestival[]>>('/admin/festivals', { params: { schoolId } })),
  find: (festivalId: number) =>
    unwrap(api.get<ApiResponse<AdminFestival>>(`/admin/festivals/${festivalId}`)),
  create: (schoolId: number, input: FestivalInput) =>
    unwrap(api.post<ApiResponse<AdminFestival>>(`/admin/schools/${schoolId}/festivals`, input)),
  update: (festivalId: number, input: Partial<FestivalInput> & { isPublic?: boolean }) =>
    unwrap(api.patch<ApiResponse<AdminFestival>>(`/admin/festivals/${festivalId}`, input)),
  /** 실제 축제는 confirmName이 축제 이름과 같아야 지워진다. */
  remove: async (festivalId: number, confirmName?: string) => {
    await api.delete<void>(`/admin/festivals/${festivalId}`, { params: { confirmName } })
  },
}

export const accountAdminApi = {
  list: () => unwrap(api.get<ApiResponse<AdminAccountView[]>>('/admin/accounts')),
  create: (input: AccountCreate) =>
    unwrap(api.post<ApiResponse<AdminAccountView>>('/admin/accounts', input)),
  update: (accountId: number, input: AccountChange) =>
    unwrap(api.patch<ApiResponse<AdminAccountView>>(`/admin/accounts/${accountId}`, input)),
  resetPassword: async (accountId: number, newPassword: string) => {
    await api.post<void>(`/admin/accounts/${accountId}/reset-password`, { newPassword })
  },
}

export const stageAdminApi = {
  list: (festivalId: number) =>
    unwrap(api.get<ApiResponse<AdminStage[]>>(`/admin/festivals/${festivalId}/stages`)),
  create: (festivalId: number, input: StageInput) =>
    unwrap(api.post<ApiResponse<AdminStage>>(`/admin/festivals/${festivalId}/stages`, input)),
  update: (stageId: number, input: Partial<StageInput>) =>
    unwrap(api.patch<ApiResponse<AdminStage>>(`/admin/stages/${stageId}`, input)),
  remove: async (stageId: number) => {
    await api.delete<void>(`/admin/stages/${stageId}`)
  },
  createZone: (stageId: number, input: { name: string; displayOrder: number }) =>
    unwrap(api.post<ApiResponse<CongestionZone>>(`/admin/stages/${stageId}/zones`, input)),
  updateZone: (
    zoneId: number,
    input: Partial<{ name: string; displayOrder: number; active: boolean }>,
  ) => unwrap(api.patch<ApiResponse<CongestionZone>>(`/admin/zones/${zoneId}`, input)),
  removeZone: async (zoneId: number) => {
    await api.delete<void>(`/admin/zones/${zoneId}`)
  },
}

export const floorplanAdminApi = {
  save: (festivalId: number, input: FloorplanInput) =>
    unwrap(api.put<ApiResponse<Floorplan>>(`/admin/festivals/${festivalId}/map/floorplan`, input)),
}

export function uploadImage(file: File) {
  const body = new FormData()
  body.append('file', file)
  return unwrap(
    api.post<ApiResponse<UploadedImage>>('/admin/images', body, {
      // 기본 JSON 헤더를 지워 브라우저가 multipart 경계를 붙이게 한다.
      headers: { 'Content-Type': undefined },
      timeout: 60000,
    }),
  )
}
