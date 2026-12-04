import api from '../apis/axios'
import type { ApiResponse, NotificationPage } from '../apis/type'
export const useNotificationApi = {
  findAll: (festivalId: number, page = 0, size = 20) =>
    api.get<ApiResponse<NotificationPage>>(`/festivals/${festivalId}/notifications`, {
      params: { page, size },
    }),
  read: (id: number) =>
    api.patch<ApiResponse<{ notificationId: number; readAt: string }>>(`/notifications/${id}/read`),
  readAll: (festivalId: number) =>
    api.patch<ApiResponse<{ readCount: number; unreadCount: number }>>(
      `/festivals/${festivalId}/notifications/read-all`,
      {},
    ),
}
