import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { Link } from '../router/festival-nav'
import { useNavigate } from '../router/festival-path'
import { useFestival } from '../app/festival-context'
import { stageAdminApi } from '../apis/admin'
import type { AdminStage } from '../apis/type'
import { congestionApi } from '../hooks/useCongestionApi'
import type { CongestionZone } from '../hooks/useCongestionApi'
import { useAction, useResource } from '../hooks/useResource'
import { NotFoundPage, Page } from '../components/layout'
import { Button, Card, ConfirmDialog, EmptyState, SectionTitle } from '../components/ui'
import { Badge, Field, SaveBar } from '../components/admin'
import { RequestState } from '../components/RequestState'

const byOrder = <T extends { displayOrder: number }>(items: T[]) =>
  [...items].sort((a, b) => a.displayOrder - b.displayOrder)

/** `/{학교}/{축제}/admin/stages` */
export function AdminStageListPage() {
  const { festival } = useFestival()
  const loader = useCallback(() => stageAdminApi.list(festival.festivalId), [festival.festivalId])
  const resource = useResource(loader)
  return (
    <Page title="무대·구역 관리" back="/admin" className="pb-28">
      <div className="page-pad">
        <p className="text-xs font-medium text-[#6b6b6b]">
          공연을 등록하려면 무대가 먼저 있어야 합니다. 구역은 무대 혼잡도를 나눠 표시할 때 씁니다.
        </p>
        <RequestState
          loading={resource.loading}
          error={resource.error}
          retry={() => void resource.refresh()}
        />
        {!!resource.data?.length && (
          <Card className="overflow-hidden">
            {byOrder(resource.data).map((stage) => (
              <Link
                key={stage.stageId}
                to={`/admin/stages/${stage.stageId}/edit`}
                className="flex items-center gap-2 border-b border-[#eee] p-4 last:border-0"
              >
                <span className="w-6 shrink-0 text-center text-xs font-bold text-[#8a8a8a]">
                  {stage.displayOrder}
                </span>
                <strong className="min-w-0 flex-1 truncate text-base">{stage.name}</strong>
                {stage.entryStatus === 'RESTRICTED' && <Badge tone="orange">입장 제한</Badge>}
              </Link>
            ))}
          </Card>
        )}
        {resource.data && !resource.data.length && <EmptyState>등록된 무대가 없습니다.</EmptyState>}
        <Link to="/admin/stages/new" className="primary-button green-gradient">
          무대 추가하기
        </Link>
      </div>
    </Page>
  )
}

export function AdminStageFormPage() {
  const { stageId } = useParams()
  const { festival } = useFestival()
  const loader = useCallback(async () => {
    const stages = await stageAdminApi.list(festival.festivalId)
    return {
      stage: stageId ? stages.find((s) => s.stageId === Number(stageId)) : null,
      nextOrder: Math.max(0, ...stages.map((s) => s.displayOrder)) + 1,
    }
  }, [festival.festivalId, stageId])
  const resource = useResource(loader)
  if (!resource.data)
    return (
      <Page title="무대" back="/admin/stages">
        <RequestState
          loading={resource.loading}
          error={resource.error}
          retry={() => void resource.refresh()}
        />
      </Page>
    )
  if (resource.data.stage === undefined) return <NotFoundPage />
  return (
    <StageForm
      key={resource.data.stage?.stageId ?? 'new'}
      stage={resource.data.stage}
      nextOrder={resource.data.nextOrder}
    />
  )
}

function StageForm({ stage, nextOrder }: { stage: AdminStage | null; nextOrder: number }) {
  const { festival, refresh, englishContent, has } = useFestival()
  const navigate = useNavigate()
  const action = useAction()
  const [name, setName] = useState(stage?.name ?? '')
  const [nameEn, setNameEn] = useState(stage?.nameEn ?? '')
  const [description, setDescription] = useState(stage?.description ?? '')
  const [displayOrder, setDisplayOrder] = useState(String(stage?.displayOrder ?? nextOrder))
  const [confirmDelete, setConfirmDelete] = useState(false)
  const back = () => navigate('/admin/stages')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void action.run(async () => {
      const input = {
        name: name.trim(),
        nameEn: nameEn.trim() || null,
        description: description.trim() || null,
        displayOrder: Number(displayOrder),
      }
      if (stage) {
        await stageAdminApi.update(stage.stageId, input)
        await refresh()
        back()
      } else {
        // 새 무대는 저장한 뒤 같은 화면에서 구역을 이어서 추가한다.
        const created = await stageAdminApi.create(festival.festivalId, input)
        await refresh()
        navigate(`/admin/stages/${created.stageId}/edit`, { replace: true })
      }
    })
  }
  return (
    <Page title={stage ? '무대 수정' : '무대 추가'} back="/admin/stages" className="pb-28">
      <form id="stage-form" className="page-pad !pb-3" onSubmit={submit}>
        <Field label="무대 이름">
          <input
            className="form-control"
            required
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 메인 무대"
          />
        </Field>
        {englishContent && (
          <Field label="영어 이름">
            <input
              className="form-control"
              maxLength={50}
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
            />
          </Field>
        )}
        <Field label="설명">
          <textarea
            className="form-control min-h-20 resize-y"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <Field
          label="표시 순서"
          hint="숫자가 작을수록 앞에 나옵니다. 1번 무대가 홈 화면에 표시됩니다."
        >
          <input
            className="form-control"
            type="number"
            inputMode="numeric"
            required
            min={1}
            max={99}
            value={displayOrder}
            onChange={(e) => setDisplayOrder(e.target.value)}
          />
        </Field>
      </form>
      <div className="page-pad !pt-2">
        {stage && has('CONGESTION') && <ZoneEditor stageId={stage.stageId} />}
        {stage && (
          <Button
            tone="red"
            className="!bg-[#ffa3a3] !text-[#3b0500]"
            disabled={action.pending}
            onClick={() => setConfirmDelete(true)}
          >
            무대 삭제하기
          </Button>
        )}
        <RequestState error={action.error} />
      </div>
      <SaveBar form="stage-form" pending={action.pending} cancel={back} />
      {stage && (
        <ConfirmDialog
          open={confirmDelete}
          admin
          title="무대 삭제"
          confirmLabel="삭제하기"
          cancelLabel="취소"
          onClose={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false)
            void action.run(async () => {
              await stageAdminApi.remove(stage.stageId)
              await refresh()
              back()
            })
          }}
        >
          '{stage.name}'을(를) 삭제할까요?
          <br />
          공연이 등록된 무대는 삭제할 수 없습니다.
        </ConfirmDialog>
      )}
    </Page>
  )
}

/** 무대의 혼잡도 구역. 줄마다 바로 저장한다. */
function ZoneEditor({ stageId }: { stageId: number }) {
  const { refresh } = useFestival()
  const loader = useCallback(() => congestionApi.zones(stageId), [stageId])
  const resource = useResource(loader)
  const action = useAction()
  const [newName, setNewName] = useState('')
  const [removing, setRemoving] = useState<CongestionZone | null>(null)
  const zones = byOrder(resource.data ?? [])
  const run = (work: () => Promise<unknown>) =>
    void action.run(async () => {
      await work()
      await Promise.all([resource.refresh(), refresh()])
    })
  return (
    <section className="flex flex-col gap-2" aria-label="혼잡도 구역">
      <SectionTitle>혼잡도 구역</SectionTitle>
      <RequestState
        loading={resource.loading}
        error={resource.error}
        retry={() => void resource.refresh()}
      />
      {!!zones.length && (
        <Card className="overflow-hidden">
          {zones.map((zone) => (
            <div
              key={zone.zoneId}
              className="flex items-center gap-2 border-b border-[#eee] px-4 py-3 last:border-0"
            >
              <input
                className="min-w-0 flex-1 rounded-lg bg-[#f6f6f6] px-2 py-1.5 text-sm font-medium"
                aria-label={`${zone.name} 구역 이름`}
                maxLength={30}
                defaultValue={zone.name}
                onBlur={(e) => {
                  const name = e.target.value.trim()
                  if (name && name !== zone.name)
                    run(() => stageAdminApi.updateZone(zone.zoneId, { name }))
                  else e.target.value = zone.name
                }}
              />
              <label className="flex shrink-0 items-center gap-1 text-xs font-medium">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--color-brand)]"
                  checked={zone.active}
                  disabled={action.pending}
                  onChange={(e) =>
                    run(() => stageAdminApi.updateZone(zone.zoneId, { active: e.target.checked }))
                  }
                />
                사용
              </label>
              <button
                type="button"
                className="shrink-0 text-xs font-bold text-danger underline"
                disabled={action.pending}
                onClick={() => setRemoving(zone)}
              >
                삭제
              </button>
            </div>
          ))}
        </Card>
      )}
      {resource.data && !zones.length && <EmptyState>등록된 구역이 없습니다.</EmptyState>}
      <div className="flex gap-2">
        <input
          className="form-control min-w-0 flex-1"
          aria-label="새 구역 이름"
          maxLength={30}
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="예: A구역"
        />
        <Button
          className="!min-h-0 !w-auto shrink-0 !px-4 !py-2 !text-sm"
          disabled={action.pending || !newName.trim()}
          onClick={() =>
            run(async () => {
              await stageAdminApi.createZone(stageId, {
                name: newName.trim(),
                displayOrder: Math.max(0, ...zones.map((z) => z.displayOrder)) + 1,
              })
              setNewName('')
            })
          }
        >
          구역 추가
        </Button>
      </div>
      <RequestState error={action.error} />
      <ConfirmDialog
        open={!!removing}
        admin
        title="구역 삭제"
        confirmLabel="삭제하기"
        cancelLabel="취소"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          const zone = removing
          setRemoving(null)
          if (zone) run(() => stageAdminApi.removeZone(zone.zoneId))
        }}
      >
        '{removing?.name}' 구역을 삭제할까요?
        <br />이 구역의 혼잡도 기록도 함께 사라집니다.
      </ConfirmDialog>
    </section>
  )
}
