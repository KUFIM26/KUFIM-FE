import api from '../apis/axios'
import type { ApiResponse, PerformanceDto, PerformanceInput } from '../apis/type'
export const usePerformanceApi = {
  findAll: (festivalId: number) =>
    api.get<ApiResponse<PerformanceDto[]>>(`/festivals/${festivalId}/performances`),
  find: (id: number) => api.get<ApiResponse<PerformanceDto>>(`/performances/${id}`),
  adminFindAll: (festivalId: number) =>
    api.get<ApiResponse<PerformanceDto[]>>(`/admin/festivals/${festivalId}/performances`),
  make: (festivalId: number, data: PerformanceInput) =>
    api.post<ApiResponse<PerformanceDto>>(`/admin/festivals/${festivalId}/performances`, data),
  update: (id: number, data: PerformanceInput) =>
    api.patch<ApiResponse<PerformanceDto>>(`/admin/performances/${id}`, data),
  delete: (id: number) => api.delete<void>(`/admin/performances/${id}`),
}
