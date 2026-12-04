# 백엔드 요청: 다중 학교 · 다중 축제

작성일 2026-12-04. FE 브랜치 `feat/multi-festival`이 이 문서의 계약대로 구현되어 있다.
기존 엔드포인트용 호환 코드는 FE에 없으므로, 이 문서가 반영되기 전에는 FE가 동작하지 않는다.

## 1. 배경

- DB는 이미 대부분의 테이블에 `festival_id`가 있지만 API가 축제를 구분하지 않는다.
- `GET /festival`, 공지 생성, 신고(`activeFestival()`), `/map`, `/map/pins`가 "ID가 가장 큰 축제"를 쓴다.
- `/booths`, `/facilities`, `/performances`, `/stages`, `/notices`와 관리자 목록이 축제 필터 없이 전부 반환한다.
- 그래서 축제를 하나 더 만들면 모든 화면의 콘텐츠가 섞인다.

목표: 한 학교가 여러 축제를 갖고, 여러 학교가 같은 서비스를 쓴다.

## 2. 확정된 규칙

| 항목 | 규칙 |
|---|---|
| 계층 | 학교 1 : N 축제. 축제는 반드시 한 학교에 속한다 |
| URL(FE) | `/{schoolSlug}/{festivalSlug}/...`. 기존 축제는 `/konkuk/2026-fall` |
| 슬러그 | `^[a-z0-9]+(-[a-z0-9]+)*$`, 2~40자. 학교 슬러그는 전역 유일, 축제 슬러그는 학교 안에서 유일 |
| 슬러그 잠금 | 축제는 한 번이라도 공개되면(`everPublished`) 슬러그 변경 불가. 학교는 소속 축제 중 하나라도 `everPublished`이면 변경 불가 |
| 예약어 | 학교 슬러그로 `admin`, `w`, `api`, `ws`, `assets`는 쓸 수 없다 |
| 공개 여부 | `is_public` 한 값. 비공개 축제는 접근 권한이 있는 관리자에게만 보인다 |
| 진행 상태 | 저장하지 않는다. `startAt`/`endAt`과 현재 시각으로 계산한다. 기존 `festival.status` 컬럼과 `FestivalStatus`는 제거 |
| 종료된 축제 | 공개 상태면 읽기 전용으로 계속 보인다. 웨이팅 등록, 신고 접수는 `endAt` 이후 거부(409 `F003`) |
| 삭제 | 축제는 삭제 가능. "실제 축제"는 이름 확인이 필요하다(5.3절). 학교는 소속 축제가 없을 때만 삭제 가능 |
| 학번 | 필수, 숫자만, 1~20자. 9자리 고정 해제 |
| 방문자 | 지금처럼 로그인 없음. `X-Client-Token`은 전 축제 공용 |

## 3. 스키마 변경

### 3.1 `school` (신규)

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `id` | BIGINT PK | |
| `slug` | VARCHAR(40) UNIQUE NOT NULL | |
| `name` | VARCHAR(100) NOT NULL | |
| `name_en` | VARCHAR(100) NULL | |
| `logo_url` | VARCHAR(500) NULL | |
| `created_at`, `updated_at` | | |

### 3.2 `festival` (변경)

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `school_id` | BIGINT NOT NULL FK → school | 추가 |
| `slug` | VARCHAR(40) NOT NULL | 추가. `UNIQUE (school_id, slug)` |
| `is_public` | BOOLEAN NOT NULL DEFAULT FALSE | 추가 |
| `ever_published` | BOOLEAN NOT NULL DEFAULT FALSE | 추가. `is_public`이 처음 TRUE가 될 때 TRUE로 바뀌고 다시 내려가지 않는다 |
| `slogan` | VARCHAR(200) NULL | 추가 |
| `slogan_en` | VARCHAR(200) NULL | 추가 |
| `control_room_phone` | VARCHAR(20) NULL | 추가 |
| `logo_url` | VARCHAR(500) NULL | 추가. 없으면 FE가 학교 로고, 그것도 없으면 기본 로고를 쓴다 |
| `primary_color` | CHAR(7) NULL | 추가. `#RRGGBB`. 없으면 기본 녹색 |
| `hero_image_url` | VARCHAR(500) NULL | 추가 |
| `features` | VARCHAR(200) NOT NULL | 추가. 쉼표로 구분한 기능 코드. 기본값은 전부 켜짐 |
| `status` | | 제거 |

기능 코드: `WAITING`, `REPORT`, `LOST_FOUND`, `CONGESTION`, `ENGLISH`.

꺼진 기능의 방문자·관리자 엔드포인트는 403 `F002`("이 축제에서 사용하지 않는 기능입니다.")로 거부한다.

### 3.3 관리자 권한

`AdminRole`: `SUPER_ADMIN`, `SCHOOL_ADMIN`(신규), `FESTIVAL_ADMIN`(신규), `BOOTH_ADMIN`.

신규 테이블:

- `admin_school (admin_account_id, school_id)` UNIQUE 쌍
- `admin_festival (admin_account_id, festival_id)` UNIQUE 쌍

기존 `admin_booth`는 그대로.

| 역할 | 범위 | 할 수 있는 일 |
|---|---|---|
| `SUPER_ADMIN` | 전체 | 학교 생성·수정·삭제, 아래 모든 것 |
| `SCHOOL_ADMIN` | 배정된 학교 | 그 학교의 축제 생성·수정·공개 전환·삭제, `FESTIVAL_ADMIN`·`BOOTH_ADMIN` 계정 관리, 아래 모든 것 |
| `FESTIVAL_ADMIN` | 배정된 축제 | 그 축제의 콘텐츠(부스, 시설, 공연, 공지, 무대, 구역, 도면, 혼잡도, 신고, 분실물) 관리, 그 축제 부스의 `BOOTH_ADMIN` 계정 관리 |
| `BOOTH_ADMIN` | 배정된 부스 | 그 부스의 웨이팅 |

`AdminAccess`에 `school(schoolId)`, `festival(festivalId)`를 추가한다. `festival(id)`는 `SUPER_ADMIN`, 해당 학교의 `SCHOOL_ADMIN`, 해당 축제의 `FESTIVAL_ADMIN`을 통과시킨다. 지금 `superAdmin()`으로 막힌 콘텐츠 관리 엔드포인트는 전부 `festival(대상의 festivalId)`로 바꾼다.

### 3.4 기타

- `waiting.student_number`: `CHAR(9)` → `VARCHAR(20)`. `WaitingCreateRequest` 검증은 `^[0-9]{1,20}$`.
- `map_pin`: `UNIQUE (target_type, target_id)`는 대상 ID가 축제별로 겹치지 않으므로 유지해도 된다.
- `booth.booth_code`: 전역 유일 유지(QR `/w/:boothCode`가 축제 구간 없이 동작해야 한다).

### 3.5 데이터 이관

1. `school`에 `(slug='konkuk', name='건국대학교', name_en='Konkuk University')` 삽입.
2. 기존 축제 행에 `school_id`=건국대, `slug='2026-fall'`, `is_public=TRUE`, `ever_published=TRUE`, `features`=전체, `slogan='건대항쟁의 순간을 직접 체험하세요!'`, `slogan_en='Step into the moment of the Konkuk uprising!'`, `control_room_phone='02-450-3990'`.
3. 축제가 둘 이상이면 슬러그는 수동으로 정한다.

## 4. 공통 응답 타입

```ts
type School = {
  schoolId: number
  slug: string
  name: string
  nameEn: string | null
  logoUrl: string | null
}

type Feature = 'WAITING' | 'REPORT' | 'LOST_FOUND' | 'CONGESTION' | 'ENGLISH'

// 목록용
type FestivalSummary = {
  festivalId: number
  slug: string
  school: School
  name: string
  nameEn: string | null
  location: string | null
  startAt: string // +09:00
  endAt: string
  isPublic: boolean
  slogan: string | null
  sloganEn: string | null
  logoUrl: string | null
  primaryColor: string | null
  heroImageUrl: string | null
}

// 단건 조회용
type Festival = FestivalSummary & {
  description: string | null
  controlRoomPhone: string | null
  features: Feature[]
  serverTime: string
  summary: { /* 기존과 동일. 단, 이 축제의 무대·부스·공연만 센다 */ }
}

// 관리자용
type AdminFestival = Festival & {
  everPublished: boolean
  /** everPublished이거나 웨이팅·신고 기록이 하나라도 있으면 true */
  realFestival: boolean
}
```

`nameEn` 키의 유무로 영어 지원을 판별하던 방식은 없어진다. FE는 `features`의 `ENGLISH`만 본다.

## 5. 엔드포인트

기본 경로는 `/api/v1`. "유지"는 경로와 형태가 그대로라는 뜻이다.

### 5.1 방문자: 학교와 축제

| 메서드 | 경로 | 응답 | 비고 |
|---|---|---|---|
| GET | `/festivals` | `FestivalSummary[]` | 공개 축제만. `startAt` 내림차순 |
| GET | `/schools/{schoolSlug}` | `School` | 없으면 404 |
| GET | `/schools/{schoolSlug}/festivals` | `FestivalSummary[]` | 그 학교의 공개 축제만 |
| GET | `/schools/{schoolSlug}/festivals/{festivalSlug}` | `Festival` | 비공개 축제는 접근 권한이 있는 관리자 세션일 때만 반환, 아니면 404 |

`GET /festival`은 제거한다.

### 5.2 방문자: 축제 콘텐츠

목록과 생성은 축제 경로 아래로 옮긴다. 응답 형태는 기존과 같다.

| 기존 | 변경 후 |
|---|---|
| `GET /stages` | `GET /festivals/{festivalId}/stages` |
| `GET /map` | `GET /festivals/{festivalId}/map` |
| `GET /map/pins` | `GET /festivals/{festivalId}/map/pins` |
| `GET /booths` | `GET /festivals/{festivalId}/booths` |
| `GET /facilities` | `GET /festivals/{festivalId}/facilities` |
| `GET /performances` | `GET /festivals/{festivalId}/performances` |
| `GET /notices` | `GET /festivals/{festivalId}/notices` |
| `GET /notifications` | `GET /festivals/{festivalId}/notifications` |
| `PATCH /notifications/read-all` | `PATCH /festivals/{festivalId}/notifications/read-all` |
| `GET /waitings/me` | `GET /festivals/{festivalId}/waitings/me` |
| `GET /reports/me` | `GET /festivals/{festivalId}/reports/me` |
| `POST /reports` | `POST /festivals/{festivalId}/reports` |
| `GET /lost-items` | `GET /festivals/{festivalId}/lost-items` |

ID로 조회하는 엔드포인트는 유지한다: `/booths/{id}`, `/booths/{id}/waiting-status`, `POST /booths/{id}/waitings`, `/facilities/{id}`, `/performances/{id}`, `/notices/{id}`, `/notifications/{id}/read`, `/waitings/{id}`, `/reports/{id}`, `/lost-items/{id}`.

비공개 축제의 콘텐츠는 방문자에게 404다.

`GET /booths/code/{code}`는 유지하되 응답에 QR 이동용 필드를 추가한다.

```ts
type BoothDto = { /* 기존 필드 */ festivalId: number; schoolSlug: string; festivalSlug: string }
```

`POST /admin/booths/{id}/qr`이 돌려주는 `url`은 지금처럼 `{origin}/w/{boothCode}`.

### 5.3 관리자: 학교와 축제

| 메서드 | 경로 | 권한 | 비고 |
|---|---|---|---|
| GET | `/admin/schools` | 로그인 | 접근 가능한 학교만. 응답 `AdminSchool[]` |
| POST | `/admin/schools` | SUPER | 본문 `SchoolInput` |
| PATCH | `/admin/schools/{schoolId}` | SUPER | 슬러그 잠금 위반 시 409 `S002` |
| DELETE | `/admin/schools/{schoolId}` | SUPER | 소속 축제가 있으면 409 `S003` |
| GET | `/admin/festivals` | 로그인 | 접근 가능한 축제 전부(비공개 포함). `?schoolId=` 선택. 응답 `AdminFestival[]` |
| POST | `/admin/schools/{schoolId}/festivals` | SUPER, 해당 SCHOOL | 본문 `FestivalInput`. 새 축제는 비공개로 생성 |
| GET | `/admin/festivals/{festivalId}` | festival 권한 | `AdminFestival` |
| PATCH | `/admin/festivals/{festivalId}` | SUPER, 해당 SCHOOL | 본문 `Partial<FestivalInput> & { isPublic?: boolean }`. 슬러그 잠금 위반 시 409 `F004` |
| DELETE | `/admin/festivals/{festivalId}` | SUPER, 해당 SCHOOL | `realFestival`이면 `?confirmName=`이 축제 이름과 같아야 한다. 다르면 409 `F005`. 하위 콘텐츠 전부 삭제 |

```ts
type AdminSchool = School & { festivalCount: number; slugLocked: boolean }
type SchoolInput = { slug: string; name: string; nameEn?: string | null; logoUrl?: string | null }
type FestivalInput = {
  slug: string
  name: string
  nameEn?: string | null
  description?: string | null
  location?: string | null
  startAt: string
  endAt: string
  slogan?: string | null
  sloganEn?: string | null
  controlRoomPhone?: string | null
  logoUrl?: string | null
  primaryColor?: string | null
  heroImageUrl?: string | null
  features: Feature[]
}
```

슬러그 중복은 409 `S001`(학교), `F001`(축제).

### 5.4 관리자: 축제 콘텐츠

목록과 생성은 `/admin/festivals/{festivalId}/...`로 옮기고 요청 본문의 `festivalId`는 없앤다. 권한은 전부 `festival(festivalId)`.

| 기존 | 변경 후 |
|---|---|
| `GET·POST /admin/booths` | `GET·POST /admin/festivals/{festivalId}/booths` |
| `GET·POST /admin/facilities` | `GET·POST /admin/festivals/{festivalId}/facilities` |
| `GET·POST /admin/performances` | `GET·POST /admin/festivals/{festivalId}/performances` |
| `POST /admin/notices` | `POST /admin/festivals/{festivalId}/notices` |
| `GET·POST /admin/stages` | `GET·POST /admin/festivals/{festivalId}/stages` |
| `GET·POST /admin/map/floorplans` | `GET·PUT /admin/festivals/{festivalId}/map/floorplan` (아래) |
| `GET /admin/reports` | `GET /admin/festivals/{festivalId}/reports` |
| `GET·POST /admin/lost-items` | `GET·POST /admin/festivals/{festivalId}/lost-items` |

`BOOTH_ADMIN`이 `GET /admin/festivals/{festivalId}/booths`를 부르면 그 축제에서 자기에게 배정된 부스만 돌려준다(지금 동작과 같다).

ID 기반 관리자 엔드포인트는 경로를 유지하고 권한 검사만 대상의 축제 기준으로 바꾼다: `/admin/booths/{id}`(+`/qr`, `/waitings`, `/waiting-config`), `/admin/facilities/{id}`, `/admin/performances/{id}`, `/admin/notices/{id}`, `/admin/stages/{id}`(+`/zones`, `/entry-status`), `/admin/zones/{id}`(+`/congestion`), `/admin/waitings/{id}/...`, `/admin/reports/{id}/...`, `/admin/lost-items/{id}/...`.

무대:

```ts
// GET /admin/festivals/{festivalId}/stages → AdminStage[]
type AdminStage = {
  stageId: number
  name: string
  nameEn: string | null
  description: string | null
  displayOrder: number
  entryStatus: 'OPEN' | 'RESTRICTED'
}
type StageInput = { name: string; nameEn?: string | null; description?: string | null; displayOrder: number }
// POST /admin/festivals/{festivalId}/stages, PATCH·DELETE /admin/stages/{stageId}
// 공연이 남아 있는 무대의 DELETE는 409 `ST01`
```

구역은 기존 `/admin/stages/{stageId}/zones`(GET, POST)와 `/admin/zones/{zoneId}`(PATCH, DELETE)를 그대로 쓴다. 입력은 `{ name, displayOrder, active }`.

도면은 축제당 하나이므로 단수 경로로 바꾼다.

```ts
// GET /admin/festivals/{festivalId}/map/floorplan → Floorplan | 404
// PUT /admin/festivals/{festivalId}/map/floorplan  본문 FloorplanInput → Floorplan (없으면 생성, 있으면 교체)
type FloorplanInput = { imageUrl: string; imageUrlEn?: string | null; width: number; height: number }
```

### 5.5 이미지 업로드

학교 로고, 축제 로고, 대표 이미지, 도면에 공통으로 쓴다.

```
POST /admin/images            multipart/form-data, 필드 file
→ 201 { imageUrl: string, width: number, height: number }
```

- 로그인한 관리자면 누구나 호출 가능(`BOOTH_ADMIN` 제외).
- 허용: `image/jpeg`, `image/png`, `image/webp`, `image/svg+xml`. 10MB 이하.
- SVG는 스크립트를 제거하고 저장한다. `width`/`height`는 `viewBox` 기준.
- `imageUrl`은 `<img src>`에 그대로 넣을 수 있는 주소.

### 5.6 관리자 계정

기존 `/admin/accounts`를 확장한다.

```ts
type AdminAccountView = {
  accountId: number
  loginId: string
  name: string
  role: 'SUPER_ADMIN' | 'SCHOOL_ADMIN' | 'FESTIVAL_ADMIN' | 'BOOTH_ADMIN'
  active: boolean
  managedSchoolIds: number[]
  managedFestivalIds: number[]
  managedBoothIds: number[]
}
type AccountCreate = {
  loginId: string
  name: string
  role: AdminAccountView['role']
  /** 12자 이상. 주면 바로 활성 상태로 생성한다 */
  password: string
  managedSchoolIds?: number[]
  managedFestivalIds?: number[]
  managedBoothIds?: number[]
}
type AccountChange = Partial<Omit<AccountCreate, 'loginId' | 'password'>> & { active?: boolean }
```

| 메서드 | 경로 | 비고 |
|---|---|---|
| GET | `/admin/accounts` | 호출자가 관리할 수 있는 계정만 |
| POST | `/admin/accounts` | |
| PATCH | `/admin/accounts/{id}` | |
| POST | `/admin/accounts/{id}/reset-password` | 기존 유지 |
| DELETE | `/admin/accounts/{id}` | 기존처럼 비활성화 |

누가 누구를 관리할 수 있는가:

- `SUPER_ADMIN`: 모든 계정.
- `SCHOOL_ADMIN`: 자기 학교 축제에 배정된 `FESTIVAL_ADMIN`, 자기 학교 축제의 부스에 배정된 `BOOTH_ADMIN`.
- `FESTIVAL_ADMIN`: 자기 축제의 부스에 배정된 `BOOTH_ADMIN`.
- 범위 밖의 역할이나 배정을 요청하면 403 `A006`.

### 5.7 로그인 세션

`GET /admin/auth/me`와 로그인 응답의 `account`를 확장한다. FE가 로그인 후 이동할 곳을 정하는 데 쓴다.

```ts
type Account = {
  accountId: number
  name: string
  role: 'SUPER_ADMIN' | 'SCHOOL_ADMIN' | 'FESTIVAL_ADMIN' | 'BOOTH_ADMIN'
  /** SCHOOL_ADMIN에게 배정된 학교. 그 외 역할은 빈 배열 */
  schools: { schoolId: number; slug: string; name: string }[]
  /**
   * FESTIVAL_ADMIN에게 배정된 축제, BOOTH_ADMIN의 부스가 속한 축제.
   * SUPER_ADMIN과 SCHOOL_ADMIN은 빈 배열(목록은 /admin/festivals에서 받는다)
   */
  festivals: { festivalId: number; slug: string; schoolSlug: string; name: string }[]
  managedBoothIds: number[]
}
```

## 6. 웹소켓 토픽

| 기존 | 변경 후 |
|---|---|
| `/topic/notice` | `/topic/festivals/{festivalId}/notice` |
| `/topic/congestion` | `/topic/festivals/{festivalId}/congestion` |

부스·웨이팅 토픽(`/topic/booth/{id}/waiting`, `/topic/waiting/{uuid}`, `/topic/admin/booth/{id}/waiting`)은 유지.

## 7. 그 밖의 서버 변경

- "최신 축제" 로직 제거: `PublicCatalogApiController`(57, 176, 185행 부근), `AdminCatalogApiController`(228행 부근), `ReportService.activeFestival()`.
- 알림(`notification`) 생성 시 대상의 `festival_id`를 넣고, 방문자 알림 목록은 축제별로 거른다.
- 분실물(`lost_item`, 아직 미구현)은 처음부터 `festival_id NOT NULL`로 만든다. `docs/backend-request-lost-found.md`의 "활성 축제 귀속" 문장은 이 문서로 대체한다.
- 문자 문구의 `[KUFIM]`은 유지한다(서비스 이름은 바꾸지 않는다).
- CSV 내보내기, 감사 로그, 개인정보 파기도 축제 단위로 걸러야 한다(FE 화면은 아직 없다).

## 8. 오류 코드

| 코드 | 상태 | 의미 |
|---|---|---|
| `S001` | 409 | 이미 쓰는 학교 주소 |
| `S002` | 409 | 공개된 축제가 있어 학교 주소를 바꿀 수 없음 |
| `S003` | 409 | 소속 축제가 있어 학교를 삭제할 수 없음 |
| `F001` | 409 | 이 학교에서 이미 쓰는 축제 주소 |
| `F002` | 403 | 이 축제에서 사용하지 않는 기능 |
| `F003` | 409 | 종료된 축제 |
| `F004` | 409 | 공개된 적이 있어 축제 주소를 바꿀 수 없음 |
| `F005` | 409 | 축제 이름 확인이 일치하지 않음 |
| `ST01` | 409 | 공연이 남아 있는 무대 |
| `A006` | 403 | 관리할 수 없는 계정 또는 배정 |
