import api from '../apis/axios'
import type { ApiResponse, NoticeDto, NoticeInput } from '../apis/type'
export const useNoticeApi = {
  findAll: (festivalId: number) =>
    api.get<ApiResponse<NoticeDto[]>>(`/festivals/${festivalId}/notices`),
  find: (id: number) => api.get<ApiResponse<NoticeDto>>(`/notices/${id}`),
  make: (festivalId: number, data: NoticeInput) =>
    api.post<ApiResponse<NoticeDto>>(`/admin/festivals/${festivalId}/notices`, data),
  update: (id: number, data: NoticeInput) =>
    api.patch<ApiResponse<NoticeDto>>(`/admin/notices/${id}`, data),
  delete: (id: number) => api.delete<void>(`/admin/notices/${id}`),
}
