import { useState } from 'react'
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { BottomActions } from './layout'
import { Asset, Button, SectionTitle } from './ui'
import { figmaAssets as assets } from '../data/figma-assets'
import { reportAssets } from '../data/report-design'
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
        className="!bg-[var(--brand-strong,#1d8a45)] on-brand !bg-none !text-base"
      >
        저장하기
      </Button>
      <Button tone="gray" className="!bg-[#cfcfcf] !text-base" onClick={cancel}>
        취소하기
      </Button>
    </BottomActions>
  )
}
/** 켜고 끄는 값. 분실물 등록의 '사진 공개'와 같은 스위치다. label 안에 넣어 쓴다. */
export function Switch(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <>
      <input type="checkbox" className="sr-only" {...props} />
      <span className="lost-switch" aria-hidden />
    </>
  )
}
/** 여러 개를 고르는 목록의 한 줄. 신고 화면의 동의 체크와 같은 표시를 쓴다. */
export function CheckRow({
  children,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { children: ReactNode }) {
  const mask = `url(${reportAssets.check}) center / contain no-repeat`
  return (
    <label className="relative flex cursor-pointer items-center gap-3 border-b border-[#eee] px-4 py-3 text-sm font-medium last:border-0">
      <input
        type="checkbox"
        className="peer absolute left-4 z-10 size-[22px] cursor-pointer opacity-0"
        {...props}
      />
      <span
        aria-hidden
        className="size-[22px] shrink-0 rounded-full bg-[#8b8b8b] opacity-50 transition-[background-color,opacity] peer-checked:bg-brand peer-checked:opacity-100 peer-focus-visible:outline-2"
        style={{ mask, WebkitMask: mask }}
      />
      {children}
    </label>
  )
}
/** 고르는 칸. 다른 폼의 셀렉트처럼 기본 화살표 대신 아이콘을 쓴다. */
export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block">
      <select className={`form-control appearance-none pr-9 ${className}`} {...props} />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
        <Asset src={assets['108:481'].imgVector2} />
      </span>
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
  const input = (
    <input
      type="file"
      className="sr-only"
      accept={IMAGE_TYPES.join(',')}
      disabled={pending}
      onChange={(e) => {
        void pick(e.target.files?.[0])
        e.target.value = ''
      }}
    />
  )
  return (
    <div className="form-field">
      <SectionTitle>{label}</SectionTitle>
      {value ? (
        <div className="lost-photo" style={{ height: wide ? 160 : 120 }}>
          <label className="block size-full cursor-pointer">
            <img
              src={value}
              alt={`고른 ${label}. 누르면 다른 파일로 바꿉니다.`}
              className="!object-contain"
            />
            {input}
          </label>
          <button
            type="button"
            aria-label={`${label} 지우기`}
            className="absolute top-2.5 right-2.5 flex size-[26px] items-center justify-center rounded-full bg-[#1a1a1a] text-sm font-bold text-white"
            onClick={() => onChange(null)}
          >
            ×
          </button>
        </div>
      ) : (
        <label className="lost-photo-add">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 8h3l1.5-2h7L17 8h3v11H4Z" />
            <circle cx="12" cy="13" r="3.2" />
          </svg>
          {pending ? '올리는 중…' : `${label} 추가`}
          <span className="text-[11px] font-medium text-[#6b6b6b]">10MB 이하</span>
          {input}
        </label>
      )}
      {hint && <span className="text-xs font-medium text-[#6b6b6b]">{hint}</span>}
      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
