import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from '../router/festival-path'
import { useFestival } from '../app/festival-context'
import { floorplanAdminApi } from '../apis/admin'
import { useAction } from '../hooks/useResource'
import { Page } from '../components/layout'
import { ImageField, SaveBar } from '../components/admin'
import { RequestState } from '../components/RequestState'

/** `/{학교}/{축제}/admin/floorplan` — 축제 지도 도면. 축제마다 하나다. */
export function AdminFloorplanPage() {
  const { festival, floorplan, pins, englishContent, refresh } = useFestival()
  const navigate = useNavigate()
  const action = useAction()
  const [image, setImage] = useState(
    floorplan
      ? { imageUrl: floorplan.imageUrl, width: floorplan.width, height: floorplan.height }
      : null,
  )
  const [imageUrlEn, setImageUrlEn] = useState(floorplan?.imageUrlEn ?? null)
  const [formError, setFormError] = useState('')
  const back = () => navigate('/admin')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!image) return setFormError('도면 이미지를 올려 주세요.')
    setFormError('')
    void action.run(async () => {
      await floorplanAdminApi.save(festival.festivalId, {
        ...image,
        imageUrlEn: englishContent ? imageUrlEn : null,
      })
      await refresh()
      back()
    })
  }
  return (
    <Page title="지도 도면 관리" back="/admin" className="pb-28">
      <form id="floorplan-form" className="page-pad" onSubmit={submit}>
        <p className="rounded-lg bg-[var(--brand-tint,#f0f2f0)] px-3 py-2 text-xs text-muted">
          부스와 시설의 위치는 도면 위의 비율(%)로 저장됩니다.
          {pins.length > 0 && (
            <>
              <br />
              <strong className="text-[#383838]">
                이미 위치가 지정된 항목이 {pins.length}개 있습니다. 같은 범위와 비율의 이미지로
                바꿔야 위치가 어긋나지 않습니다.
              </strong>
            </>
          )}
        </p>
        <ImageField
          label="도면 이미지"
          hint={
            image
              ? `${image.width} × ${image.height}`
              : '부스와 시설의 위치를 지정하려면 도면이 먼저 있어야 합니다.'
          }
          value={image?.imageUrl ?? null}
          wide
          onChange={(url) => {
            if (!url) setImage(null)
          }}
          onUploaded={(uploaded) => {
            setImage(uploaded)
            setFormError('')
          }}
        />
        {englishContent && (
          <ImageField
            label="영어 도면 이미지"
            hint="영어 화면에서 보여줄 도면입니다. 한국어 도면과 같은 범위·비율이어야 합니다. 비우면 한국어 도면을 씁니다."
            value={imageUrlEn}
            wide
            onChange={setImageUrlEn}
          />
        )}
        {formError && (
          <p role="alert" className="text-sm text-danger">
            {formError}
          </p>
        )}
      </form>
      <RequestState error={action.error} />
      <SaveBar form="floorplan-form" pending={action.pending} cancel={back} />
    </Page>
  )
}
