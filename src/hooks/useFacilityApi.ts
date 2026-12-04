import api from '../apis/axios'
import type { ApiResponse, FacilityDto, FacilityInput } from '../apis/type'
export const useFacilityApi = {
  findAll: (festivalId: number) =>
    api.get<ApiResponse<FacilityDto[]>>(`/festivals/${festivalId}/facilities`),
  find: (id: number) => api.get<ApiResponse<FacilityDto>>(`/facilities/${id}`),
  adminFindAll: (festivalId: number) =>
    api.get<ApiResponse<FacilityDto[]>>(`/admin/festivals/${festivalId}/facilities`),
  make: (festivalId: number, data: FacilityInput) =>
    api.post<ApiResponse<FacilityDto>>(`/admin/festivals/${festivalId}/facilities`, data),
  update: (id: number, data: FacilityInput) =>
    api.patch<ApiResponse<FacilityDto>>(`/admin/facilities/${id}`, data),
  delete: (id: number) => api.delete<void>(`/admin/facilities/${id}`),
}
