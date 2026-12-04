import { AdminGuard, GlobalAdminGuard, LoginPage } from '../pages/AuthPages'
import { createBrowserRouter } from 'react-router-dom'
import { FeatureRoute, FestivalLayout, OpenFestivalRoute, RootLayout } from '../components/layout'
import HomePage from '../pages/HomePage'
import AdminCongestionPage from '../pages/AdminCongestionPage'
import MenuPage from '../pages/MenuPage'
import MapPage from '../pages/MapPage'
import { BoothsPage, BoothDetailPage } from '../pages/BoothsPage'
import { PerformancesPage, PerformanceDetailPage } from '../pages/PerformancesPage'
import { NoticesPage, NoticeDetailPage, NotificationsPage } from '../pages/NoticesPage'
import { WaitingPage, ScanPage, WaitingRegisterPage, QrEntryPage } from '../pages/WaitingPages'
import { NoticeFormPage, PerformanceFormPage, BoothFormPage } from '../pages/AdminForms'
import { AdminWaitingListPage, AdminQueuePage, AdminSettingsPage } from '../pages/AdminWaitingPages'
import { ErrorPage, GuidePage, LoadingPage, NotFoundPage, PreviewPage } from '../pages/UtilityPages'

import { ReportLandingPage, ReportFormPage, ReportDetailPage } from '../pages/ReportPages'
import { AdminReportListPage, AdminReportDetailPage } from '../pages/AdminReportPages'
import { LostFoundPage, LostFoundDetailPage } from '../pages/LostFoundPages'
import {
  AdminLostItemListPage,
  AdminLostItemFormPage,
  AdminLostItemDetailPage,
} from '../pages/AdminLostItemPages'
import { FestivalPickerPage, SchoolPage } from '../pages/FestivalPickerPages'
import { AdminHomePage } from '../pages/AdminHomePage'
import { AdminSchoolListPage, AdminSchoolFormPage } from '../pages/AdminSchoolPages'
import { AdminFestivalFormPage } from '../pages/AdminFestivalPages'
import { AdminAccountListPage, AdminAccountFormPage } from '../pages/AdminAccountPages'
import { AdminStageListPage, AdminStageFormPage } from '../pages/AdminStagePages'
import { AdminFloorplanPage } from '../pages/AdminFloorplanPage'

// Browser history routes. Configure your static host to fall back to index.html.
//
// 주소 구조
//   /                         축제 선택
//   /{학교}                    그 학교의 축제 목록
//   /{학교}/{축제}/…            방문자 화면
//   /{학교}/{축제}/admin/…      그 축제의 콘텐츠 관리 (세션과 축제 권한 필요)
//   /admin/…                  학교·축제·계정 관리 (세션 필요)
//   /w/{부스코드}               인쇄된 부스 QR. 부스가 속한 축제로 보낸다.
// `admin`, `w`는 학교 슬러그로 쓸 수 없다(src/router/paths.ts).
export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <FestivalPickerPage /> },
      { path: 'w/:boothCode', element: <QrEntryPage /> },
      { path: 'admin/login', element: <LoginPage /> },
      {
        path: 'admin',
        element: <GlobalAdminGuard />,
        children: [
          { index: true, element: <AdminHomePage /> },
          { path: 'schools', element: <AdminSchoolListPage /> },
          { path: 'schools/new', element: <AdminSchoolFormPage key="new" /> },
          { path: 'schools/:schoolId/edit', element: <AdminSchoolFormPage /> },
          { path: 'festivals/new', element: <AdminFestivalFormPage key="new" /> },
          { path: 'festivals/:festivalId/edit', element: <AdminFestivalFormPage /> },
          { path: 'accounts', element: <AdminAccountListPage /> },
          { path: 'accounts/new', element: <AdminAccountFormPage key="new" /> },
          { path: 'accounts/:accountId/edit', element: <AdminAccountFormPage /> },
        ],
      },
      { path: ':schoolSlug', element: <SchoolPage /> },
      {
        path: ':schoolSlug/:festivalSlug',
        element: <FestivalLayout />,
        children: [
          { index: true, element: <HomePage />, handle: { bottomNav: true } },
          { path: 'menu', element: <MenuPage />, handle: { bottomNav: true } },
          { path: 'map', element: <MapPage />, handle: { bottomNav: true } },
          { path: 'booths', element: <BoothsPage /> },
          { path: 'booths/:id', element: <BoothDetailPage /> },
          { path: 'performances', element: <PerformancesPage /> },
          { path: 'performances/:id', element: <PerformanceDetailPage /> },
          { path: 'notices', element: <NoticesPage /> },
          { path: 'notices/:id', element: <NoticeDetailPage /> },
          { path: 'notifications', element: <NotificationsPage /> },
          {
            element: <FeatureRoute feature="WAITING" />,
            children: [
              { path: 'waiting', element: <WaitingPage />, handle: { bottomNav: true } },
              {
                element: <OpenFestivalRoute />,
                children: [
                  { path: 'waiting/scan', element: <ScanPage /> },
                  { path: 'waiting/register/:boothId', element: <WaitingRegisterPage /> },
                ],
              },
            ],
          },
          {
            element: <FeatureRoute feature="REPORT" />,
            children: [
              { path: 'report', element: <ReportLandingPage /> },
              {
                element: <OpenFestivalRoute />,
                children: [{ path: 'report/new', element: <ReportFormPage /> }],
              },
              { path: 'report/:id', element: <ReportDetailPage /> },
            ],
          },
          {
            element: <FeatureRoute feature="LOST_FOUND" />,
            children: [
              { path: 'lost-found', element: <LostFoundPage /> },
              { path: 'lost-found/:id', element: <LostFoundDetailPage /> },
            ],
          },
          {
            path: 'admin',
            element: <AdminGuard />,
            children: [
              { index: true, element: <MenuPage admin />, handle: { bottomNav: true } },
              { path: 'notices', element: <NoticesPage admin /> },
              { path: 'notices/new', element: <NoticeFormPage key="new" /> },
              { path: 'notices/:id/edit', element: <NoticeFormPage /> },
              { path: 'performances', element: <PerformancesPage admin /> },
              { path: 'performances/new', element: <PerformanceFormPage key="new" /> },
              { path: 'performances/:id/edit', element: <PerformanceFormPage /> },
              { path: 'booths', element: <BoothsPage admin /> },
              { path: 'booths/new', element: <BoothFormPage key="new" /> },
              { path: 'booths/:id/edit', element: <BoothFormPage /> },
              { path: 'stages', element: <AdminStageListPage /> },
              { path: 'stages/new', element: <AdminStageFormPage key="new" /> },
              { path: 'stages/:stageId/edit', element: <AdminStageFormPage /> },
              { path: 'floorplan', element: <AdminFloorplanPage /> },
              {
                element: <FeatureRoute feature="WAITING" />,
                children: [
                  { path: 'waiting', element: <AdminWaitingListPage /> },
                  { path: 'waiting/:boothId', element: <AdminQueuePage /> },
                  { path: 'waiting/:boothId/settings', element: <AdminSettingsPage /> },
                ],
              },
              {
                element: <FeatureRoute feature="CONGESTION" />,
                children: [{ path: 'congestion', element: <AdminCongestionPage /> }],
              },
              {
                element: <FeatureRoute feature="REPORT" />,
                children: [
                  { path: 'reports', element: <AdminReportListPage /> },
                  { path: 'reports/:id', element: <AdminReportDetailPage /> },
                ],
              },
              {
                element: <FeatureRoute feature="LOST_FOUND" />,
                children: [
                  { path: 'lost-items', element: <AdminLostItemListPage /> },
                  { path: 'lost-items/new', element: <AdminLostItemFormPage key="new" /> },
                  { path: 'lost-items/:id', element: <AdminLostItemDetailPage /> },
                  { path: 'lost-items/:id/edit', element: <AdminLostItemFormPage /> },
                ],
              },
            ],
          },
          { path: 'guide', element: <GuidePage /> },
          { path: 'preview', element: <PreviewPage /> },
          { path: 'loading', element: <LoadingPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage global /> },
    ],
  },
])
