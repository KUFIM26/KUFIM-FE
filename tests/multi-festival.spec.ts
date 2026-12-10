import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { F, festival, mockApi, school } from './api-fixture'
import type { AdminFestival } from '../src/apis/type'

const json = (data: unknown, status = 200) => ({
  status,
  json: { success: true, data, error: null },
})
const day = 86400000
const iso = (offsetDays: number) => new Date(Date.now() + offsetDays * day).toISOString()
// 지금 진행 중인 축제, 다른 학교의 예정 축제, 끝난 축제
const ongoing: AdminFestival = { ...festival, startAt: iso(-1), endAt: iso(1) }
const other: AdminFestival = {
  ...festival,
  festivalId: 2,
  slug: '2027-spring',
  name: '한빛 봄 축제',
  school: { schoolId: 2, slug: 'hanbit', name: '한빛대학교', nameEn: null, logoUrl: null },
  startAt: iso(30),
  endAt: iso(32),
}
const past: AdminFestival = {
  ...festival,
  festivalId: 3,
  slug: '2025-fall',
  name: '작년 가을 축제',
  startAt: iso(-400),
  endAt: iso(-398),
}

test('picker groups festivals by school, puts past ones last and opens the chosen festival', async ({
  page,
}) => {
  await mockApi(page)
  await page.route('**/api/v1/festivals', (route) => route.fulfill(json([past, other, ongoing])))
  // 진행 중인 축제가 하나뿐이면 주소만 치고 들어온 방문자를 그 축제로 바로 보낸다.
  await page.goto('/')
  await expect(page).toHaveURL(F)
  await page.goto('/?all')
  await expect(page.getByRole('heading', { name: '어느 축제에 오셨나요?' })).toBeVisible()
  const current = page.getByRole('region', { name: '진행 중·예정' })
  await expect(current.getByRole('link', { name: /서버 축제/ })).toContainText('진행 중')
  await expect(current.getByRole('link', { name: /한빛 봄 축제/ })).toContainText('예정')
  await expect(current.getByRole('link', { name: '한빛대학교', exact: true })).toHaveAttribute(
    'href',
    '/hanbit',
  )
  const ended = page.getByRole('region', { name: '지난 축제' })
  await expect(ended.getByRole('link', { name: /작년 가을 축제/ })).toContainText('종료')
  await expect(current.getByRole('link', { name: /작년 가을 축제/ })).toHaveCount(0)
  await page.screenshot({ path: 'test-results/multi-picker.png', fullPage: true })
  await current.getByRole('link', { name: /서버 축제/ }).click()
  await expect(page).toHaveURL(F)
  await expect(page.getByRole('heading', { name: '서버 축제' })).toBeVisible()
  await expect(page.getByText('KUFIM · 건국대학교')).toBeVisible()
  await expect(page.getByRole('heading', { name: '서버 슬로건' })).toBeVisible()
})

test('school page lists only that school and unknown addresses are not found', async ({ page }) => {
  await mockApi(page)
  await page.goto('/konkuk')
  await expect(page.getByRole('heading', { name: '건국대학교 축제' })).toBeVisible()
  await expect(page.getByRole('link', { name: /서버 축제/ })).toHaveAttribute('href', F)
  await page.goto('/nowhere')
  await expect(page.getByText('404')).toBeVisible()
  // 없는 축제와 비공개 축제는 방문자에게 똑같이 없는 화면이다.
  await page.goto('/konkuk/hidden-festival')
  await expect(page.getByText('404')).toBeVisible()
  await page.getByRole('link', { name: '홈으로 가기' }).click()
  await expect(page).toHaveURL('/')
})

test('a feature turned off disappears from navigation, menu and routes', async ({ page }) => {
  await mockApi(page, { festival: { features: ['REPORT'], slogan: null } })
  await page.goto(F)
  const nav = page.getByRole('navigation', { name: '주 메뉴' })
  await expect(nav.getByRole('link', { name: '홈', exact: true })).toBeVisible()
  await expect(nav.getByRole('link', { name: '웨이팅', exact: true })).toHaveCount(0)
  await expect(page.getByText('무대 혼잡도')).toHaveCount(0)
  // 영어를 끈 축제는 언어 전환이 없다.
  await expect(page.getByRole('group', { name: '언어 바꾸기' })).toHaveCount(0)
  await page.goto(`${F}/menu`)
  await expect(page.getByRole('link', { name: /신고/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /분실물/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /웨이팅/ })).toHaveCount(0)
  await page.goto(`${F}/waiting`)
  await expect(page.getByText('404')).toBeVisible()
  await page.goto(`${F}/lost-found`)
  await expect(page.getByText('404')).toBeVisible()
})

test('festival colour themes the page and is removed outside the festival', async ({ page }) => {
  await mockApi(page, { festival: { primaryColor: '#1d4ed8' } })
  const brand = () =>
    page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--color-brand').trim(),
    )
  await page.goto(F)
  await expect(page.getByRole('heading', { name: '서버 축제' })).toBeVisible()
  expect(await brand()).toBe('#1d4ed8')
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '어느 축제에 오셨나요?' })).toBeVisible()
  // 축제를 벗어나면 덮어쓴 값이 지워져 기본 녹색으로 돌아간다.
  expect(await brand()).not.toBe('#1d4ed8')
  expect(
    await page.evaluate(() => document.documentElement.style.getPropertyValue('--color-brand')),
  ).toBe('')
})

test('student number is no longer limited to nine digits', async ({ page }) => {
  await mockApi(page)
  await page.goto(`${F}/waiting/register/7`)
  const input = page.getByPlaceholder('학번을 입력하세요')
  await input.fill('2023-1234567890')
  await expect(input).toHaveValue('20231234567890')
  expect(await input.evaluate((element: HTMLInputElement) => element.validity.valid)).toBe(true)
})

async function adminApi(page: Page, role: Parameters<typeof mockApi>[1]['role']) {
  const state = await mockApi(page, { loggedIn: true, role })
  const calls: { method: string; path: string; body: unknown; query: string }[] = []
  const record = (route: import('@playwright/test').Route) => {
    const request = route.request()
    const url = new URL(request.url())
    calls.push({
      method: request.method(),
      path: url.pathname.replace('/api/v1', ''),
      body: request.postDataJSON(),
      query: url.search,
    })
  }
  await page.route('**/api/v1/admin/schools/1/festivals', (route) => {
    record(route)
    return route.fulfill(
      json({ ...festival, ...route.request().postDataJSON(), festivalId: 9, isPublic: false }, 201),
    )
  })
  await page.route('**/api/v1/admin/festivals/1?*', (route) => {
    record(route)
    return route.fulfill({ status: 204 })
  })
  await page.route('**/api/v1/admin/festivals/1', (route) => {
    if (route.request().method() === 'GET') return route.fallback()
    record(route)
    return route.request().method() === 'DELETE'
      ? route.fulfill({ status: 204 })
      : route.fulfill(json({ ...festival, ...route.request().postDataJSON() }))
  })
  return { state, calls }
}

test('super admin sees every school, creates a festival and lands in its admin', async ({
  page,
}) => {
  const { calls } = await adminApi(page, 'SUPER_ADMIN')
  await page.goto('/admin')
  await expect(page.getByText('총관리자')).toBeVisible()
  await expect(page.getByRole('link', { name: '학교 관리' })).toBeVisible()
  await expect(page.getByRole('link', { name: '관리자 계정 관리' })).toBeVisible()
  await expect(page.getByRole('link', { name: /서버 축제/ })).toHaveAttribute('href', `${F}/admin`)
  await page.screenshot({ path: 'test-results/multi-admin-home.png', fullPage: true })
  await page.getByRole('link', { name: '축제 만들기' }).click()
  await expect(page).toHaveURL('/admin/festivals/new?school=1')
  await page.getByLabel('축제 이름', { exact: true }).fill('2027 봄 대동제')
  await page.getByRole('textbox', { name: /^주소/ }).fill('2027-Spring')
  await expect(page.getByRole('textbox', { name: /^주소/ })).toHaveValue('2027-spring')
  await page.getByLabel('시작 일시').fill('2027-05-12T10:00')
  await page.getByLabel('종료 일시').fill('2027-05-11T23:00')
  // 스위치는 줄 전체가 누르는 영역이다.
  await page.getByText('무대 혼잡도', { exact: true }).click()
  await expect(page.getByLabel('무대 혼잡도')).not.toBeChecked()
  await page.getByRole('button', { name: '저장하기' }).click()
  await expect(page.getByRole('alert')).toContainText('종료 일시는 시작 일시보다')
  await page.getByLabel('종료 일시').fill('2027-05-14T23:00')
  await page.screenshot({ path: 'test-results/multi-festival-form.png', fullPage: true })
  await page.getByRole('button', { name: '저장하기' }).click()
  // 새 축제는 비공개로 만들어지고, 바로 콘텐츠를 채울 관리 화면으로 간다.
  await expect(page).toHaveURL('/konkuk/2027-spring/admin')
  expect(calls).toHaveLength(1)
  expect(calls[0]).toMatchObject({ method: 'POST', path: '/admin/schools/1/festivals' })
  expect(calls[0].body).toMatchObject({
    slug: '2027-spring',
    name: '2027 봄 대동제',
    startAt: '2027-05-12T10:00:00+09:00',
    endAt: '2027-05-14T23:00:00+09:00',
    primaryColor: null,
    features: ['WAITING', 'REPORT', 'LOST_FOUND', 'ENGLISH'],
  })
})

test('deleting a real festival steers to archiving and needs the name typed to delete', async ({
  page,
}) => {
  const { calls } = await adminApi(page, 'SUPER_ADMIN')
  await page.goto('/admin/festivals/1/edit')
  // 공개된 적이 있는 축제는 주소를 바꿀 수 없다.
  await expect(page.getByRole('textbox', { name: /^주소/ })).toBeDisabled()
  await page.getByRole('button', { name: '축제 삭제하기' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: '실제로 운영된 축제입니다' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '영구 삭제' })).toHaveCount(0)
  await page.screenshot({ path: 'test-results/multi-delete-dialog.png' })
  await dialog.getByRole('button', { name: '그래도 삭제하기' }).click()
  const remove = dialog.getByRole('button', { name: '영구 삭제' })
  await expect(remove).toBeDisabled()
  await dialog.getByRole('textbox').fill('서버 축')
  await expect(remove).toBeDisabled()
  // 보관을 고르면 삭제하지 않고 비공개로만 돌린다.
  await dialog.getByRole('button', { name: '비공개로 보관하기' }).click()
  await expect(dialog).toBeHidden()
  await expect.poll(() => calls.length).toBe(1)
  expect(calls[0]).toMatchObject({
    method: 'PATCH',
    path: '/admin/festivals/1',
    body: { isPublic: false },
  })
  await page.getByRole('button', { name: '축제 삭제하기' }).click()
  await dialog.getByRole('button', { name: '그래도 삭제하기' }).click()
  await dialog.getByRole('textbox').fill('서버 축제')
  await dialog.getByRole('button', { name: '영구 삭제' }).click()
  await expect(page).toHaveURL('/admin')
  expect(calls[1]).toMatchObject({ method: 'DELETE', path: '/admin/festivals/1' })
  expect(new URLSearchParams(calls[1].query).get('confirmName')).toBe('서버 축제')
})

test('each role lands in its own scope after sign-in', async ({ page }) => {
  await mockApi(page, { loggedIn: true, role: 'FESTIVAL_ADMIN' })
  await page.goto('/admin')
  await expect(page).toHaveURL(`${F}/admin`)
  await expect(page.getByRole('link', { name: '무대·구역 관리' })).toBeVisible()
  // 축제 관리자는 축제 자체의 설정(이름, 공개, 삭제)에는 들어가지 못한다.
  await expect(page.getByRole('link', { name: '축제 설정' })).toHaveCount(0)
  await page.goto('/admin/festivals/1/edit')
  await expect(page).toHaveURL(`${F}/admin`)
})

test('booth admin goes to waiting and school admin manages the festival settings', async ({
  page,
}) => {
  const state = await mockApi(page, { loggedIn: true, role: 'BOOTH_ADMIN' })
  await page.goto('/admin')
  await expect(page).toHaveURL(`${F}/admin/waiting`)
  await page.goto(`${F}/admin/stages`)
  await expect(page).toHaveURL(`${F}/admin/waiting`)
  state.role = 'SCHOOL_ADMIN'
  await page.goto('/admin')
  await expect(page.getByText('학교 관리자')).toBeVisible()
  await expect(page.getByRole('link', { name: '학교 관리' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: '설정', exact: true })).toHaveAttribute(
    'href',
    '/admin/festivals/1/edit',
  )
})

test('a single-festival admin opens account management from the festival menu', async ({
  page,
}) => {
  const state = await mockApi(page, { loggedIn: true, role: 'FESTIVAL_ADMIN' })
  await page.route('**/api/v1/admin/accounts', (route) =>
    route.fulfill(
      json([
        {
          accountId: 9,
          loginId: 'booth-staff',
          name: '부스 담당',
          role: 'BOOTH_ADMIN',
          active: true,
          managedSchoolIds: [],
          managedFestivalIds: [],
          managedBoothIds: [7],
        },
      ]),
    ),
  )
  // 맡은 축제가 하나뿐이면 `/admin`이 축제 메뉴로 넘어오므로 계정 관리는 이 메뉴에서 연다.
  await page.goto('/admin')
  await expect(page).toHaveURL(`${F}/admin`)
  await page.getByRole('link', { name: '관리자 계정 관리' }).click()
  await expect(page).toHaveURL('/admin/accounts')
  await expect(page.getByRole('heading', { name: '관리자 계정 관리' })).toBeVisible()
  await expect(page.getByRole('link', { name: /부스 담당/ })).toContainText('부스 1개')
  // 축제 관리자는 부스 관리자 계정만 만든다.
  await page.getByRole('link', { name: '계정 추가하기' }).click()
  await expect(page.getByLabel('역할').getByRole('option')).toHaveText(['부스 관리자'])
  // 뒤로 가면 다시 축제 메뉴로 돌아온다.
  await page.goto('/admin/accounts')
  await page.getByRole('button', { name: '뒤로' }).click()
  await expect(page).toHaveURL(`${F}/admin`)
  await expect(page.getByRole('heading', { name: '관리자 메뉴' })).toBeVisible()
  // 부스 관리자에게는 항목이 없고, 주소를 쳐도 웨이팅으로 돌아간다.
  state.role = 'BOOTH_ADMIN'
  await page.goto(`${F}/admin`)
  await expect(page.getByRole('link', { name: 'QR 웨이팅 관리' })).toBeVisible()
  await expect(page.getByRole('link', { name: '관리자 계정 관리' })).toHaveCount(0)
  await page.goto('/admin/accounts')
  await expect(page).toHaveURL(`${F}/admin/waiting`)
})

test('an admin of another festival is sent back to their own scope', async ({ page }) => {
  await mockApi(page, { loggedIn: true, role: 'FESTIVAL_ADMIN' })
  await page.route('**/api/v1/admin/auth/me', (route) =>
    route.fulfill(
      json({
        accountId: 5,
        name: '다른 축제 담당',
        role: 'FESTIVAL_ADMIN',
        schools: [],
        festivals: [
          { festivalId: 2, slug: '2027-spring', schoolSlug: 'hanbit', name: '한빛 봄 축제' },
          { festivalId: 4, slug: '2027-fall', schoolSlug: 'hanbit', name: '한빛 가을 축제' },
        ],
        managedBoothIds: [],
      }),
    ),
  )
  await page.goto(`${F}/admin/notices`)
  await expect(page).toHaveURL('/admin')
  await expect(page.getByRole('link', { name: '한빛 봄 축제' })).toHaveAttribute(
    'href',
    '/hanbit/2027-spring/admin',
  )
  await expect(page.getByRole('link', { name: '한빛 가을 축제' })).toBeVisible()
})

test('stages, zones and the floorplan are managed from the festival admin', async ({ page }) => {
  await mockApi(page, { loggedIn: true })
  const stages = [
    { stageId: 3, name: '호수 무대', nameEn: null, description: null, displayOrder: 1 },
  ].map((stage) => ({ ...stage, entryStatus: 'OPEN' as const }))
  const zones: { zoneId: number; stageId: number; name: string; displayOrder: number }[] = []
  const saved: unknown[] = []
  await page.route('**/api/v1/admin/festivals/1/stages', (route) => {
    if (route.request().method() === 'GET') return route.fulfill(json(stages))
    const created = { ...route.request().postDataJSON(), stageId: 8, entryStatus: 'OPEN' as const }
    stages.push(created)
    return route.fulfill(json(created, 201))
  })
  await page.route('**/api/v1/admin/stages/8/zones', (route) => {
    if (route.request().method() === 'POST')
      zones.push({ ...route.request().postDataJSON(), zoneId: 21, stageId: 8 })
    return route.fulfill(
      route.request().method() === 'POST'
        ? json(zones[0], 201)
        : json({
            zones: zones.map((zone) => ({
              ...zone,
              active: true,
              level: null,
              estimatedPeople: null,
              updatedAt: null,
            })),
          }),
    )
  })
  await page.route('**/api/v1/admin/images', (route) =>
    route.fulfill(json({ imageUrl: '/assets/map.svg', width: 1200, height: 800 }, 201)),
  )
  await page.route('**/api/v1/admin/festivals/1/map/floorplan', (route) => {
    saved.push(route.request().postDataJSON())
    return route.fulfill(json({ ...route.request().postDataJSON() }))
  })
  await page.goto(`${F}/admin`)
  await page.getByRole('link', { name: '무대·구역 관리' }).click()
  await expect(page.getByRole('link', { name: /호수 무대/ })).toBeVisible()
  await page.getByRole('link', { name: '무대 추가하기' }).click()
  await page.getByLabel('무대 이름').fill('잔디 무대')
  await expect(page.getByLabel('표시 순서')).toHaveValue('2')
  await page.getByRole('button', { name: '저장하기' }).click()
  // 저장하면 같은 무대의 수정 화면에서 구역을 이어서 추가한다.
  await expect(page).toHaveURL(`${F}/admin/stages/8/edit`)
  await page.getByLabel('새 구역 이름').fill('A구역')
  await page.getByRole('button', { name: '구역 추가' }).click()
  await expect(page.getByLabel('A구역 구역 이름')).toHaveValue('A구역')
  expect(zones[0]).toMatchObject({ name: 'A구역', displayOrder: 1 })

  await page.goto(`${F}/admin/floorplan`)
  await page.getByRole('button', { name: '저장하기' }).click()
  await expect(page.getByRole('alert')).toContainText('도면 이미지를 올려 주세요')
  await page.locator('input[type=file]').setInputFiles({
    name: 'map.png',
    mimeType: 'image/png',
    buffer: Buffer.from('png'),
  })
  await expect(page.getByText('1200 × 800')).toBeVisible()
  await page.getByRole('button', { name: '저장하기' }).click()
  await expect(page).toHaveURL(`${F}/admin`)
  expect(saved).toEqual([
    { imageUrl: '/assets/map.svg', width: 1200, height: 800, imageUrlEn: null },
  ])
})

test('account form assigns a scope that matches the role', async ({ page }) => {
  await mockApi(page, { loggedIn: true })
  const created: unknown[] = []
  await page.route('**/api/v1/admin/accounts', (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill(
        json([
          {
            accountId: 1,
            loginId: 'root',
            name: '테스트 관리자',
            role: 'SUPER_ADMIN',
            active: true,
            managedSchoolIds: [],
            managedFestivalIds: [],
            managedBoothIds: [],
          },
        ]),
      )
    created.push(route.request().postDataJSON())
    return route.fulfill(json({}, 201))
  })
  await page.goto('/admin/accounts')
  await expect(page.getByRole('link', { name: /테스트 관리자/ })).toContainText('root · 전체')
  await page.getByRole('link', { name: '계정 추가하기' }).click()
  await page.getByLabel('아이디').fill('festival-staff')
  await page.getByLabel('이름', { exact: true }).fill('기획단')
  await page.getByLabel('비밀번호').fill('short')
  await page.getByLabel('역할').selectOption('FESTIVAL_ADMIN')
  await page.getByLabel(`${school.name} · 서버 축제`).check()
  await page.getByRole('button', { name: '저장하기' }).click()
  expect(created).toHaveLength(0)
  await page.getByLabel('비밀번호').fill('long-enough-password')
  await page.getByRole('button', { name: '저장하기' }).click()
  await expect(page).toHaveURL('/admin/accounts')
  expect(created).toEqual([
    {
      loginId: 'festival-staff',
      name: '기획단',
      password: 'long-enough-password',
      role: 'FESTIVAL_ADMIN',
      managedSchoolIds: [],
      managedFestivalIds: [1],
      managedBoothIds: [],
    },
  ])
})

test('an ended festival stays readable but closes new waiting and reports', async ({ page }) => {
  await mockApi(page, {
    festival: { serverTime: '2026-10-12T09:00:00+09:00', heroImageUrl: '/assets/map.svg' },
  })
  await page.goto(F)
  await expect(page.getByRole('heading', { name: '서버 축제' })).toBeVisible()
  // 대표 이미지는 홈 상단 배너의 배경이 된다.
  await expect(page.locator('section.brand-gradient')).toHaveCSS(
    'background-image',
    /url\(".*\/assets\/map\.svg"\)/,
  )
  await page.goto(`${F}/booths/7`)
  await expect(page.getByRole('heading', { name: '테스트 부스' })).toBeVisible()
  await expect(page.getByRole('link', { name: /QR/ })).toHaveCount(0)
  await page.route('**/api/v1/festivals/1/reports/me', (route) =>
    route.fulfill(json({ content: [] })),
  )
  await page.goto(`${F}/report`)
  await expect(page.getByRole('heading', { name: '나의 신고 내역' })).toBeVisible()
  await expect(page.getByRole('link', { name: '신고하기' })).toHaveCount(0)
  for (const path of ['/waiting/scan', '/waiting/register/7', '/report/new']) {
    await page.goto(F + path)
    await expect(page.getByRole('heading', { name: '종료된 축제' })).toBeVisible()
  }
  await page.getByRole('link', { name: '홈으로 가기' }).click()
  await expect(page).toHaveURL(F)
})

test('a light key colour turns text on it and brand-coloured text black, and tints the background', async ({
  page,
}) => {
  await mockApi(page, { festival: { primaryColor: '#ffe066' } })
  await page.goto(F)
  await expect(page.getByRole('heading', { name: '서버 축제' })).toBeVisible()
  const value = (name: string) =>
    page.evaluate(
      (n) => document.documentElement.style.getPropertyValue(n).trim().toLowerCase(),
      name,
    )
  expect(await value('--color-on-brand')).toBe('#111111')
  expect(await value('--color-brand-ink')).toBe('#111111')
  // 배경은 주색 쪽으로 물든 아주 옅은 색이다.
  expect(await value('--color-canvas')).toBe('#fffdf4')
  const slogan = page.getByRole('heading', { name: '서버 슬로건' })
  expect(await slogan.evaluate((e) => getComputedStyle(e).color)).toBe('rgb(17, 17, 17)')
})

test('a dark key colour keeps white text on it and uses the colour itself for brand text', async ({
  page,
}) => {
  await mockApi(page, { festival: { primaryColor: '#1d4ed8' } })
  await page.goto(F)
  const slogan = page.getByRole('heading', { name: '서버 슬로건' })
  await expect(slogan).toBeVisible()
  expect(await slogan.evaluate((e) => getComputedStyle(e).color)).toBe('rgb(255, 255, 255)')
  expect(
    await page.evaluate(() =>
      document.documentElement.style.getPropertyValue('--color-brand-ink').trim(),
    ),
  ).toBe('#1d4ed8')
})
