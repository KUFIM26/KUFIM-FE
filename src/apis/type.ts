export type ApiResponse<T> = {
  success: boolean
  data: T
  error: { code: string; message: string } | null
}
export type AcceptingStatus = 'OPEN' | 'PAUSED' | 'CLOSED'
export type WaitingStatus =
  'WAITING' | 'CALLED' | 'ENTERED' | 'CANCELED' | 'AUTO_CANCELED' | 'NO_SHOW'
export type OrganizerType = 'STUDENT_COUNCIL' | 'COLLEGE' | 'CLUB' | 'INDIVIDUAL' | 'UNIVERSITY'
export type FacilityType =
  'CONTROL_ROOM' | 'RESTROOM' | 'ALCOHOL_SALES' | 'PHOTO_BOOTH' | 'SMOKING_AREA'
export type PerformanceType = 'BAND' | 'DANCE' | 'ARTIST' | 'OTHER'
export type NoticeCategory = 'URGENT' | 'PERFORMANCE' | 'SAFETY' | 'TRAFFIC' | 'INFO'
export type Pin = { xPercent: number; yPercent: number }
export type School = {
  schoolId: number
  slug: string
  name: string
  nameEn: string | null
  logoUrl: string | null
}
/** 축제마다 켜고 끌 수 있는 기능. 계약: docs/backend-request-multi-festival.md */
export type Feature = 'WAITING' | 'REPORT' | 'LOST_FOUND' | 'CONGESTION' | 'ENGLISH'
export const FEATURES: Feature[] = ['WAITING', 'REPORT', 'LOST_FOUND', 'CONGESTION', 'ENGLISH']
/** 목록에 쓰는 축제 요약 */
export type FestivalSummary = {
  festivalId: number
  slug: string
  school: School
  name: string
  nameEn: string | null
  location: string | null
  startAt: string
  endAt: string
  isPublic: boolean
  slogan: string | null
  sloganEn: string | null
  logoUrl: string | null
  primaryColor: string | null
  heroImageUrl: string | null
}
export type Festival = FestivalSummary & {
  description: string | null
  controlRoomPhone: string | null
  features: Feature[]
  serverTime: string
  summary: {
    operatingBoothCount: number
    todayPerformanceCount: number
    stageEntrySummary: { stageId: number; entryStatus: 'OPEN' | 'RESTRICTED' }[]
  }
}
export type AdminFestival = Festival & {
  everPublished: boolean
  /** 공개된 적이 있거나 방문자 기록이 있는 축제. 삭제할 때 이름 확인이 필요하다. */
  realFestival: boolean
}
export type AdminSchool = School & { festivalCount: number; slugLocked: boolean }
export type SchoolInput = {
  slug: string
  name: string
  nameEn: string | null
  logoUrl: string | null
}
export type FestivalInput = {
  slug: string
  name: string
  nameEn: string | null
  description: string | null
  location: string | null
  startAt: string
  endAt: string
  slogan: string | null
  sloganEn: string | null
  controlRoomPhone: string | null
  logoUrl: string | null
  primaryColor: string | null
  heroImageUrl: string | null
  features: Feature[]
}
export type AdminStage = {
  stageId: number
  name: string
  nameEn: string | null
  description: string | null
  displayOrder: number
  entryStatus: 'OPEN' | 'RESTRICTED'
}
export type StageInput = {
  name: string
  nameEn: string | null
  description: string | null
  displayOrder: number
}
export type FloorplanInput = {
  imageUrl: string
  imageUrlEn: string | null
  width: number
  height: number
}
export type UploadedImage = { imageUrl: string; width: number; height: number }
export type Stage = {
  stageId: number
  festivalId?: number
  name: string
  nameEn?: string | null
  entryStatus: 'OPEN' | 'RESTRICTED'
  displayOrder: number
  zones?: {
    zoneId: number
    displayOrder: number
    level: 'SMOOTH' | 'NORMAL' | 'CROWDED' | 'VERY_CROWDED' | null
    estimatedPeople: number | null
    updatedAt: string | null
  }[]
}
export type BoothDto = {
  boothId: number
  festivalId?: number
  /** QR 진입(/w/:boothCode)에서 축제 경로로 이동할 때 쓴다. 코드 조회 응답에만 있다. */
  schoolSlug?: string
  festivalSlug?: string
  name: string
  nameEn?: string | null
  placeEn?: string | null
  descriptionEn?: string | null
  organizerType: OrganizerType
  period: 'DAY' | 'NIGHT'
  place: string
  operatingHours: string | null
  description?: string | null
  waitingEnabled: boolean
  waitingTeamCount?: number | null
  estimatedWaitMinutes?: number | null
  waitingStatus?: AcceptingStatus | 'DISABLED'
  acceptingStatus?: AcceptingStatus
  pin: Pin | null
}
export type FacilityDto = {
  facilityId: number
  festivalId?: number
  type: FacilityType
  name: string
  nameEn?: string | null
  placeEn?: string | null
  description: string | null
  place: string
  operatingHours: string | null
  pin: Pin | null
}
export type PerformanceDto = {
  performanceId: number
  festivalId?: number
  title: string
  titleEn?: string | null
  descriptionEn?: string | null
  type: PerformanceType
  stageId: number
  stageName?: string
  stageNameEn?: string | null
  place?: string
  startAt: string
  endAt: string
  status?: 'PAST' | 'NOW' | 'NEXT'
  description?: string | null
  additionalDescription?: string | null
  castMembers?: string | null
  setlist?: string | null
}
export type NoticeDto = {
  noticeId: number
  title: string
  content: string
  titleEn?: string | null
  contentEn?: string | null
  category: NoticeCategory
  publishedAt: string
  unread?: boolean | null
}
export type Floorplan = {
  imageUrl: string
  /** 영어 지도. 서버가 아직 내려주지 않으면 프런트에 들어 있는 영어 지도로 대신한다. */
  imageUrlEn?: string | null
  width: number
  height: number
}
export type MapPin = Pin & {
  pinId: number
  targetType: 'BOOTH' | 'FACILITY' | 'STAGE'
  targetId: number
  name: string
}
export type AdminRole = 'SUPER_ADMIN' | 'SCHOOL_ADMIN' | 'FESTIVAL_ADMIN' | 'BOOTH_ADMIN'
export type Account = {
  accountId: number
  name: string
  role: AdminRole
  /** SCHOOL_ADMIN에게 배정된 학교. 그 외 역할은 빈 배열. */
  schools: { schoolId: number; slug: string; name: string }[]
  /** FESTIVAL_ADMIN에게 배정된 축제, BOOTH_ADMIN의 부스가 속한 축제. 그 외 역할은 빈 배열. */
  festivals: { festivalId: number; slug: string; schoolSlug: string; name: string }[]
  managedBoothIds: number[]
}
export type AdminAccountView = {
  accountId: number
  loginId: string
  name: string
  role: AdminRole
  active: boolean
  managedSchoolIds: number[]
  managedFestivalIds: number[]
  managedBoothIds: number[]
}
export type AccountCreate = {
  loginId: string
  name: string
  role: AdminRole
  password: string
  managedSchoolIds: number[]
  managedFestivalIds: number[]
  managedBoothIds: number[]
}
export type AccountChange = Partial<Omit<AccountCreate, 'loginId' | 'password'>> & {
  active?: boolean
}
export type WaitingInput = {
  studentNumber: string
  phoneNumber: string
  partySize: number
  privacyConsent: boolean
}
export type WaitingTicket = {
  waitingId: string
  boothId: number
  boothName: string
  waitingNumber: number
  partySize: number
  status: WaitingStatus
  aheadTeamCount: number
  position: number | null
  estimatedWaitMinutes: number
  registeredAt: string
  calledAt: string | null
  lastRecalledAt: string | null
  recallCount: number
  autoCancelAt: string | null
  closedAt: string | null
  closeReason: string | null
  serverTime: string
  smsStatus?: string
}
export type WaitingInfo = {
  boothId: number
  waitingEnabled: boolean
  acceptingStatus: AcceptingStatus
  effectiveWaitingStatus: AcceptingStatus | 'DISABLED'
  waitingTeamCount: number
  estimatedWaitMinutes: number
  myActiveWaitingId: string | null
}
export type WaitingConfig = {
  waitingEnabled: boolean
  acceptingStatus: AcceptingStatus
  estimateMinutesPerTeam: number
  autoCancelMinutes: number
}
export type QueueItem = WaitingTicket & {
  studentNumberMasked: string
  phoneNumberMasked: string
  elapsedMinutes: number
}
export type Queue = {
  content: QueueItem[]
  waitingTeamCount: number
  estimatedWaitMinutes: number
  acceptingStatus: AcceptingStatus
  serverTime: string
}
export type Notification = {
  notificationId: number
  type: 'NOTICE' | 'WAITING_CALL' | 'WAITING_AUTO_CANCELED' | 'REPORT_STATUS'
  title: string
  body: string
  createdAt: string
  readAt: string | null
  reportId?: number | null
  noticeId: number | null
  waitingId: string | null
}
export type NotificationPage = {
  content: Notification[]
  page: number
  totalPages: number
  totalElements: number
  unreadCount: number
}
export type NoticeInput = {
  title: string
  content: string
  category: NoticeCategory
  titleEn?: string | null
  contentEn?: string | null
}
export type BoothInput = {
  name: string
  organizerType: OrganizerType
  period: 'DAY' | 'NIGHT'
  place: string
  description: string
  operatingHours: string
  waitingEnabled: boolean
  pin: Pin | null
  nameEn?: string | null
  placeEn?: string | null
  descriptionEn?: string | null
}
export type FacilityInput = {
  type: FacilityType
  name: string
  description: string
  place: string
  operatingHours: string
  pin: Pin | null
  nameEn?: string | null
  placeEn?: string | null
}
export type PerformanceInput = {
  stageId: number
  title: string
  type: PerformanceType
  description: string
  additionalDescription: string
  castMembers: string
  setlist: string
  startAt: string
  endAt: string
  titleEn?: string | null
  descriptionEn?: string | null
}
