# 긴급 신고 기능 명세 (프런트엔드)

작성일: 2026-11-03
관련 문서: [backend-request-report.md](./backend-request-report.md) (백엔드 API 계약)

## 1. 목표

방문자가 전체 메뉴의 "긴급 신고"에서 신고를 보내고, 총괄 관리자가 신고를 **신청 → 접수 → 처리 중 → 완료** 상태로 관리한다. 방문자는 같은 기기에서 자기 신고의 진행 상태를 확인하고, 상태가 바뀌면 앱 내 알림과 문자를 받는다.

## 2. 확정된 요구사항

| 항목 | 결정 |
| --- | --- |
| 방문자 식별 | 로그인 없음. 기존 `X-Client-Token`(localStorage UUID)으로 소유 확인 |
| 작성자 정보 | 이름(필수, 10자) + 전화번호(필수, 숫자 11자리) + 개인정보 동의(필수) |
| 입력 항목 | 유형, 제목(30자), 이름, 전화번호, 장소(자유 텍스트 50자), 내용(300자) |
| 신고 유형 | 안전사고 `SAFETY` / 분실물 `LOST_ITEM` / 시설불편 `FACILITY` / 기타 `OTHER`, 기본값 기타 |
| 사진 첨부 | 없음 (텍스트만) |
| 상태 | `SUBMITTED` 신청 → `RECEIVED` 접수 → `IN_PROGRESS` 처리 중 → `COMPLETED` 완료, 방문자 취소 시 `CANCELED` |
| 상태 전이 | 자동 방식. 관리자가 상세를 열면 접수, 메모를 저장하면 처리 중, "완료 처리" 버튼으로 완료. 되돌리기 불가. 취소된 신고는 열어도 바뀌지 않음 |
| 반려/무효 | 별도 상태 없음. 완료 처리 + 처리 메모에 사유 기록 |
| 방문자 취소 | 신청 상태일 때만 가능 |
| 처리 메모 | 관리자가 입력(300자). 접수 상태에서 저장하면 처리 중으로 전환, 처리 중에는 메모만 갱신, 완료 처리 시 함께 저장 가능. 최신 메모만 표시. 변경 이력은 서버 감사 로그 |
| 신고자 알림 | 상태가 바뀔 때(접수·처리 중·완료) 앱 내 개인 알림 + 문자. 처리 중 상태에서 메모만 고치면 앱 알림만. 알림 클릭 시 `/report/{id}` 이동 |
| 관리 권한 | `SUPER_ADMIN`만 |
| 관리자 갱신 | 10초 폴링 (웹소켓 없음) |
| 남용 방지 | 서버 속도 제한: 토큰당 분당 3건, IP당 분당 20건 (`429 C004`) |
| 연락처 보호 | 관리자 목록·상세는 마스킹, "연락처 보기" 클릭 시에만 전체 번호 (열람 기록) |
| 개인정보 파기 | 종결(완료·취소) 후 기존 파기 API에서 이름·전화번호·토큰 마스킹 |
| 축제 범위 | 활성 축제에 귀속. 삭제 기능 없음 |
| 홈 진입점 | 추가하지 않음. 전체 메뉴 "서비스 > 긴급 신고"에서만 진입 |
| 백엔드 준비 전 확인 | `VITE_REPORT_MOCK=true`일 때만 동작하는 브라우저 저장소 기반 목(mock). 운영 빌드 제외 |

## 3. 상태 모델

```
SUBMITTED ──(관리자가 상세 열람)──▶ RECEIVED ──(첫 메모 저장)──▶ IN_PROGRESS ──(완료 처리)──▶ COMPLETED
    │                                    └──────────────(완료 처리, 메모 없이도 가능)──────────────▲
    ▼
CANCELED (방문자가 신청 상태에서 취소, 이후 변경 불가)
```

상태 표시 색 (배지):

| 상태 | 한글 | 색 |
| --- | --- | --- |
| SUBMITTED | 신청 | 회색 |
| RECEIVED | 접수 | 파랑 |
| IN_PROGRESS | 처리 중 | 주황 |
| COMPLETED | 완료 | 초록 |
| CANCELED | 취소 | 빨강 |

방문자 상세에는 4단계 진행 표시줄(신청·접수·처리 중·완료)을 배지와 함께 보여주고, 취소된 신고는 진행 표시줄 대신 취소 배지만 보여준다.

## 4. 화면 구성

### 4.1 방문자

| 경로 | 화면 | 내용 |
| --- | --- | --- |
| `/report` | 긴급 신고 랜딩 | 상황실 안내 카드("상황실 위치 확인하기" → 지도), "신고하기" 버튼, 내 신고 내역 목록(최신순, 제목·유형·상태 배지·등록 시각). 내역이 없으면 빈 상태 안내 |
| `/report/new` | 신고 폼 | **디자인은 사용자가 피그마로 작성해 전달 예정.** 입력 항목은 2절 기준. 제출 성공 시 `/report/{id}`로 이동하며 "신고가 접수되었습니다" 안내 |
| `/report/:id` | 신고 상세 | 진행 표시줄 + 배지, 제목·유형·장소·내용·작성자 이름·등록 시각, 처리 메모(있을 때), 신청 상태면 "신고 취소" 버튼(확인 대화상자) |
| `/notifications` | 알림함(기존) | `REPORT_STATUS` 알림 항목 클릭 시 `/report/{reportId}`로 이동 |

### 4.2 관리자 (SUPER_ADMIN)

| 경로 | 화면 | 내용 |
| --- | --- | --- |
| `/admin` | 관리자 메뉴(기존) | "서비스" 섹션에 "긴급 신고 관리" 추가 (SUPER_ADMIN에게만 표시) |
| `/admin/reports` | 신고 목록 | 상단 녹색 카드에 상태별 건수(신청/접수/처리 중/완료), 상태 탭(전체·신청·접수·처리 중·완료, 기본 "신청"), 신고 카드(제목, 유형, 장소, 경과 시간, 배지). 10초 폴링 |
| `/admin/reports/:id` | 신고 상세 | 열 때 신청 상태면 자동 접수 요청 후 안내. 전체 내용 + 마스킹된 전화번호, "연락처 보기", 진행 표시줄, 처리 메모 입력(300자). 하단 "메모 저장"(메모 필수, 접수→처리 중)과 "완료 처리"(확인 팝업). 완료·취소 건은 읽기 전용. 저장 후 `smsStatus`에 따라 문자 발송 결과 안내 |

취소된 신고는 "전체" 탭과 "완료" 탭에서 함께 보이며 배지로 구분한다.

## 5. 프런트엔드 구현 계획

### 5.1 추가·수정 파일

| 파일 | 작업 |
| --- | --- |
| `src/apis/type.ts` | `ReportCategory`, `ReportStatus`, `ReportDto`, `AdminReportDto`, `ReportInput`, `ReportMemoInput`, 알림 DTO에 `reportId` 추가 |
| `src/apis/adapters.ts` | `reportCategoryLabels`, `reportStatusLabels`, 배지 색 매핑 |
| `src/hooks/useReportApi.ts` | 방문자: `create`, `mine`, `find`, `cancel` / 관리자: `list(status, page)`, `find`, `receive`, `saveMemo`, `complete`, `contact`. `VITE_REPORT_MOCK`이 켜져 있으면 목 구현으로 교체 |
| `src/apis/reportMock.ts` | localStorage 기반 목. 등록·조회·취소·관리자 목록·자동 접수·메모 저장·완료 처리·연락처 조회를 흉내 냄. `import.meta.env.DEV && VITE_REPORT_MOCK === 'true'`일 때만 번들에 포함 |
| `src/pages/ReportPages.tsx` | `ReportLandingPage`, `ReportFormPage`, `ReportDetailPage` |
| `src/pages/AdminReportPages.tsx` | `AdminReportListPage`, `AdminReportDetailPage` |
| `src/components/report.tsx` | `ReportStatusBadge`, `ReportProgress`(진행 표시줄), `ReportCard` |
| `src/router/router.tsx` | `/report`, `/report/new`, `/report/:id`, `/admin/reports`, `/admin/reports/:id` 등록. 기존 `GuidePage report` 제거 |
| `src/pages/MenuPage.tsx` | 관리자 서비스 섹션에 "긴급 신고 관리" 추가 |
| `src/pages/NoticesPage.tsx` | 알림함에서 `reportId`가 있는 항목은 `/report/{id}`로 이동 |
| `src/data/screens.ts` | 미리보기 목록에 신고 화면 5개 추가 |
| `.env.example` | `VITE_REPORT_MOCK=` 항목 추가 |

### 5.2 공용 컴포넌트 재사용

기존 `Page`, `Card`, `Button`, `Tabs`, `Chips`, `ConfirmDialog`, `EmptyState`, `RequestState`, `BottomActions`, `Stats`, `SectionTitle`과 녹색 그라데이션(`green-gradient`), 카드 그림자(`shadow-card`)를 그대로 사용한다. 폼 입력은 `form-field`, `form-control` 클래스를 따른다.

### 5.3 데이터 흐름

- 조회는 `useResource(loader, pollMs)`로 통일. 관리자 목록은 `pollMs = 10000`.
- 쓰기는 `useAction`으로 중복 제출을 막고 오류는 `RequestState`로 표시.
- 방문자 요청에는 axios 인터셉터가 `X-Client-Token`을 자동으로 붙이므로 추가 처리 없음.
- 관리자 요청은 기존 세션·CSRF 처리를 그대로 탄다(`/admin/` 경로 401 시 로그인으로 이동).

### 5.4 검증 (클라이언트)

| 필드 | 규칙 |
| --- | --- |
| 유형 | 4개 중 하나, 기본 기타 |
| 제목 | 1~30자 |
| 이름 | 1~10자 |
| 전화번호 | 숫자 11자리 (하이픈 입력 시 제거) |
| 장소 | 1~50자 |
| 내용 | 1~300자, 남은 글자 수 표시 |
| 개인정보 동의 | 체크 필수. 문구: "신고 접수와 처리 결과 안내를 위해 이름, 전화번호를 수집·이용하며, 축제 종료 후 파기합니다." |

서버 오류 코드 매핑: `C001` 입력 안내, `C004` "요청이 많습니다"(기존 처리), `R001` 404 화면, `R002` 소유권 없음 안내, `R003`/`R005` 상태 안내.

## 6. 미결 항목

| 항목 | 상태 |
| --- | --- |
| 사용자 화면 디자인 | Figma `E. 긴급신고`(E-1 안내, E-2 작성, E-2 중단 팝업, E-3 신고 보기) 수령. 상태 표시는 범례 대신 명세의 4단계 진행 표시줄을 쓰기로 확정. 신고 유형 선택, 처리 메모, 취소 버튼·팝업, 취소 배지, 빈 상태는 디자인에 없어 시안으로 보완 |
| 관리자 화면 디자인 | 시안 [mockups/report-mockup.html](./mockups/report-mockup.html) (T-1, R-1~R-6, 자동 상태 전환 반영). 사용자가 Figma로 옮겨 수정한 뒤 확정 |
| 디자인과 명세 차이 | 이름 길이(디자인 15자, 명세 10자), 장소 길이 표기 없음, E-3 배지 문구 "진행중", E-3 전화번호 노출(방문자 응답에 전화번호 포함 필요), 상황실 전화번호 데이터 출처 |
| 알림·기능 범위 | 접수 자동 전환 때도 문자를 보낼지(현재: 보냄), 신고 수정 지원 여부(현재: 미지원, 취소만 가능). 백엔드 요청서 8절과 같은 목록 |
| 백엔드 구현 | `backend-request-report.md` 기준으로 별도 진행. 완료 전까지 FE는 목 모드로 확인 |

## 7. 검증 체크리스트

- [ ] 목 모드에서 신고 등록 → 상세 이동 → 랜딩 내역에 표시
- [ ] 신청 상태 취소 → 배지 "취소", 취소 버튼 사라짐
- [ ] 관리자 목록 상태 탭·건수 일치, 10초 폴링 동작
- [ ] 신청 건 상세를 열면 접수로 바뀌고 안내 표시, 다시 열어도 중복 요청·알림 없음
- [ ] 접수 건에서 메모 저장 시 처리 중, 처리 중에서 메모 저장 시 상태 유지
- [ ] 완료 처리 확인 팝업 후 완료, 완료·취소 건은 읽기 전용
- [ ] 연락처 보기 클릭 전 마스킹 유지
- [ ] 알림함에서 신고 알림 클릭 시 상세 이동
- [ ] BOOTH_ADMIN 계정에는 메뉴 항목이 보이지 않음
- [ ] `npm run build`, `npm run lint` 통과, 운영 빌드에 목 코드 미포함
