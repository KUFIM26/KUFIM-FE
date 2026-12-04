import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { BottomActions } from './layout'
import { Button, SectionTitle } from './ui'
import { IMAGE_MAX_BYTES, IMAGE_TYPES, uploadImage } from '../apis/admin'
import type { UploadedImage } from '../apis/type'
import { errorMessage } from '../apis/axios'

// 관리자 폼이 함께 쓰는 조각들.

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="form-field">
      <SectionTitle>{label}</SectionTitle>
      {children}
      {hint && <span className="text-xs font-medium text-[#6b6b6b]">{hint}</span>}
    </label>
  )
}
export function SaveBar({
  form,
  cancel,
  pending,
}: {
  form: string
  cancel: () => void
  pending: boolean
}) {
  return (
    <BottomActions>
      <Button
        type="submit"
        form={form}
        disabled={pending}
        className="!bg-[var(--brand-strong,#1d8a45)] !bg-none !text-base"
      >
        저장하기
      </Button>
      <Button tone="gray" className="!bg-[#cfcfcf] !text-base" onClick={cancel}>
        취소하기
      </Button>
    </BottomActions>
  )
}
export function Badge({
  tone,
  children,
}: {
  tone: 'green' | 'gray' | 'orange'
  children: ReactNode
}) {
  const tones = {
    green: 'bg-[#12aa49] text-white',
    gray: 'bg-[#e3e3e3] text-[#383838]',
    orange: 'bg-[#ff8b3d] text-white',
  }
  return (
    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${tones[tone]}`}>
      {children}
    </span>
  )
}

/** 사진을 고르면 바로 올리고, 받은 주소를 돌려준다. */
export function ImageField({
  label,
  hint,
  value,
  onChange,
  onUploaded,
  wide = false,
}: {
  label: string
  hint?: string
  value: string | null
  onChange: (url: string | null) => void
  /** 도면처럼 가로·세로 크기가 필요할 때 */
  onUploaded?: (image: UploadedImage) => void
  wide?: boolean
}) {
  const id = useId()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const pick = async (file?: File) => {
    if (!file) return
    setError('')
    if (!IMAGE_TYPES.includes(file.type))
      return setError('JPG, PNG, WebP, SVG 파일만 올릴 수 있습니다.')
    if (file.size > IMAGE_MAX_BYTES) return setError('10MB 이하의 파일만 올릴 수 있습니다.')
    setPending(true)
    try {
      const image = await uploadImage(file)
      onChange(image.imageUrl)
      onUploaded?.(image)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setPending(false)
    }
  }
  return (
    <div className="form-field">
      <SectionTitle>{label}</SectionTitle>
      <div className="card flex items-center gap-3 p-3">
        {value ? (
          <img
            src={value}
            alt={`${label} 미리보기`}
            className={`shrink-0 rounded-lg bg-[#f3f3f3] object-contain ${wide ? 'h-20 w-32' : 'size-16'}`}
          />
        ) : (
          <div
            className={`flex shrink-0 items-center justify-center rounded-lg bg-[#f3f3f3] text-xs text-[#9a9a9a] ${wide ? 'h-20 w-32' : 'size-16'}`}
          >
            없음
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <label
            htmlFor={id}
            className="cursor-pointer rounded-lg bg-[#eee] px-3 py-2 text-center text-sm font-bold text-[#383838]"
          >
            {pending ? '올리는 중…' : value ? '다른 파일로 바꾸기' : '파일 고르기'}
          </label>
          <input
            id={id}
            type="file"
            className="sr-only"
            accept={IMAGE_TYPES.join(',')}
            disabled={pending}
            onChange={(e) => {
              void pick(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          {value && (
            <button
              type="button"
              className="text-xs font-bold text-danger underline"
              onClick={() => onChange(null)}
            >
              지우기
            </button>
          )}
        </div>
      </div>
      {hint && <span className="text-xs font-medium text-[#6b6b6b]">{hint}</span>}
      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
