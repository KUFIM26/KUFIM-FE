import api from '../apis/axios'
import type { ApiResponse, BoothDto, BoothInput, WaitingInfo } from '../apis/type'
export const useBoothApi = {
  findAll: (
    festivalId: number,
    params?: { sort?: 'popular'; limit?: number; waitingOnly?: boolean },
  ) => api.get<ApiResponse<BoothDto[]>>(`/festivals/${festivalId}/booths`, { params }),
  find: (id: number) => api.get<ApiResponse<BoothDto>>(`/booths/${id}`),
  findByCode: (code: string) =>
    api.get<ApiResponse<BoothDto>>(`/booths/code/${encodeURIComponent(code)}`),
  status: (id: number) => api.get<ApiResponse<WaitingInfo>>(`/booths/${id}/waiting-status`),
  adminFindAll: (festivalId: number) =>
    api.get<ApiResponse<BoothDto[]>>(`/admin/festivals/${festivalId}/booths`),
  make: (festivalId: number, data: BoothInput) =>
    api.post<ApiResponse<BoothDto>>(`/admin/festivals/${festivalId}/booths`, data),
  update: (id: number, data: BoothInput) =>
    api.patch<ApiResponse<BoothDto>>(`/admin/booths/${id}`, data),
  delete: (id: number) => api.delete<void>(`/admin/booths/${id}`),
  issueQr: (id: number) =>
    api.post<ApiResponse<{ boothId: number; boothCode: string; url: string }>>(
      `/admin/booths/${id}/qr`,
    ),
  qr: (id: number) =>
    api.get<Blob>(`/admin/booths/${id}/qr`, {
      responseType: 'blob',
      headers: { Accept: 'image/png, application/json' },
    }),
}
