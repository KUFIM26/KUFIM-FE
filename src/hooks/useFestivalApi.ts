import api from '../apis/axios'
import type {
  ApiResponse,
  Festival,
  FestivalSummary,
  School,
  Stage,
  Floorplan,
  MapPin,
} from '../apis/type'

/** 방문자용 학교·축제 조회. 계약: docs/backend-request-multi-festival.md */
export const useFestivalApi = {
  /** 공개된 축제 전부 */
  findAll: () => api.get<ApiResponse<FestivalSummary[]>>('/festivals'),
  school: (schoolSlug: string) =>
    api.get<ApiResponse<School>>(`/schools/${encodeURIComponent(schoolSlug)}`),
  findBySchool: (schoolSlug: string) =>
    api.get<ApiResponse<FestivalSummary[]>>(`/schools/${encodeURIComponent(schoolSlug)}/festivals`),
  find: (schoolSlug: string, festivalSlug: string) =>
    api.get<ApiResponse<Festival>>(
      `/schools/${encodeURIComponent(schoolSlug)}/festivals/${encodeURIComponent(festivalSlug)}`,
    ),
  stages: (festivalId: number) => api.get<ApiResponse<Stage[]>>(`/festivals/${festivalId}/stages`),
  map: (festivalId: number) =>
    api.get<ApiResponse<{ floorplan: Floorplan }>>(`/festivals/${festivalId}/map`),
  pins: (festivalId: number) => api.get<ApiResponse<MapPin[]>>(`/festivals/${festivalId}/map/pins`),
}
