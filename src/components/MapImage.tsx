import { useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { Link } from '../router/festival-nav'
import { useFestival } from '../app/festival-context'
import type { Floorplan } from '../apis/type'
import type { Booth } from '../data/models'
import { useImageSize } from '../hooks/useImageSize'
import { useTranslation } from 'react-i18next'

type Point = { x: number; y: number }
type View = Point & { scale: number }
type Props = {
  className?: string
  variant?: 'map' | 'mini' | 'picker'
  markers?: Booth[]
  selectedPoint?: Point | null
  onSelect?: (point: Point) => void
  /** Mini preview: the point (percent) to keep centered and mark. Defaults to the map centre. */
  focus?: Point | null
}
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

export function MapImage({ className = '', variant = 'map', ...props }: Props) {
  const { floorplan: korean } = useFestival()
  const { t, i18n } = useTranslation()
  // 영어 화면에서는 영어 지도를 쓴다. 한국어 지도와 크기·배치가 같아 핀 좌표는 그대로다.
  // 서버가 영어 주소를 주지 않는 동안에는 기본 지도(map.svg)만 프런트의 영어 지도로 바꾼다.
  const english =
    korean?.imageUrlEn ||
    (korean?.imageUrl.endsWith('/assets/map.svg')
      ? korean.imageUrl.replace(/map\.svg$/, 'map_eng.svg')
      : undefined)
  const stored =
    korean && i18n.language === 'en' && english ? { ...korean, imageUrl: english } : korean
  // Lay the map out by the image file itself, so a replaced image never gets
  // stretched to stale width/height values saved with the floorplan.
  const size = useImageSize(stored?.imageUrl, stored)
  if (!stored)
    return (
      <div
        className={`flex items-center justify-center bg-[var(--brand-tint-strong,#e8eee9)] p-5 text-sm text-muted ${className}`}
      >
        {t('map.none')}
      </div>
    )
  if (!size)
    return (
      <div
        className={`flex items-center justify-center bg-[var(--brand-tint,#f4f7f1)] p-5 text-sm text-muted ${className}`}
        data-map-variant={variant}
      >
        {t('map.loading')}
      </div>
    )
  const floorplan = { ...stored, width: size.width, height: size.height }
  if (variant === 'mini') {
    // Cover the box (full width, overflow cropped) and slide the map so the focus point
    // sits as close to the centre as the map edges allow.
    const focus = props.focus ?? { x: 50, y: 50 }
    const ratio = floorplan.height / floorplan.width
    const width = `max(100cqw, calc(100cqh / ${ratio}))`
    const height = `calc(${width} * ${ratio})`
    return (
      <div
        className={`relative w-full overflow-hidden bg-[var(--brand-tint,#f4f7f1)] ${className}`}
        data-map-variant={variant}
        style={{ containerType: 'size' }}
      >
        <div
          className="absolute"
          data-map-content
          style={{
            width,
            height,
            left: `clamp(calc(100cqw - ${width}), calc(50cqw - ${width} * ${focus.x / 100}), 0px)`,
            top: `clamp(calc(100cqh - ${height}), calc(50cqh - ${height} * ${focus.y / 100}), 0px)`,
          }}
        >
          <img
            src={floorplan.imageUrl}
            alt={t('map.alt')}
            draggable={false}
            className="block h-full w-full"
          />
          {props.focus && (
            <span
              aria-label={t('map.pinned')}
              className="absolute"
              style={{ left: `${props.focus.x}%`, top: `${props.focus.y}%` }}
            >
              <span className="absolute -translate-x-1/2 -translate-y-full text-brand-ink">
                <span className="block size-5 rounded-full border-[5px] border-white bg-brand shadow" />
                <span className="mx-auto block size-2 rotate-45 bg-brand -mt-1" />
              </span>
            </span>
          )}
        </div>
      </div>
    )
  }
  return (
    <MapCanvas
      key={`${floorplan.imageUrl}:${floorplan.width}:${floorplan.height}`}
      floorplan={floorplan}
      variant={variant}
      className={className}
      {...props}
    />
  )
}

function MapCanvas({
  floorplan,
  className,
  variant,
  markers = [],
  selectedPoint,
  onSelect,
}: Props & { floorplan: Floorplan }) {
  const { t } = useTranslation()
  const viewport = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>({ x: 0, y: 0, scale: 1 })
  const current = useRef(view)
  const pointers = useRef(new Map<number, Point>())
  const moved = useRef(false)
  const gesture = useRef<{ view: View; center: Point; distance: number } | null>(null)
  const geometry = () => {
    const box = viewport.current!.getBoundingClientRect()
    // 100% covers the whole viewport (both width and height filled); overflow is panned.
    const fit = Math.max(box.width / floorplan.width, box.height / floorplan.height)
    return { box, width: floorplan.width * fit, height: floorplan.height * fit }
  }
  const apply = (next: View) => {
    const { box, width, height } = geometry()
    const w = width * next.scale,
      h = height * next.scale
    current.current = {
      scale: next.scale,
      x: w <= box.width ? (box.width - w) / 2 : clamp(next.x, box.width - w, 0),
      y: h <= box.height ? (box.height - h) / 2 : clamp(next.y, box.height - h, 0),
    }
    setView(current.current)
  }
  const reset = () => {
    pointers.current.clear()
    gesture.current = null
    const { box, width, height } = geometry()
    apply({ x: (box.width - width) / 2, y: (box.height - height) / 2, scale: 1 })
  }
  const zoom = (factor: number, anchor?: Point) => {
    const { box } = geometry()
    const point = anchor ?? { x: box.width / 2, y: box.height / 2 }
    const before = current.current,
      scale = clamp(before.scale * factor, 1, 5)
    apply({
      scale,
      x: point.x - ((point.x - before.x) * scale) / before.scale,
      y: point.y - ((point.y - before.y) * scale) / before.scale,
    })
  }
  useLayoutEffect(() => {
    const element = viewport.current!
    const observer = new ResizeObserver(reset)
    observer.observe(element)
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      const box = element.getBoundingClientRect()
      zoom(Math.exp(-clamp(event.deltaY, -100, 100) * 0.005), {
        x: event.clientX - box.left,
        y: event.clientY - box.top,
      })
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => {
      observer.disconnect()
      element.removeEventListener('wheel', wheel)
    }
    // This canvas remounts when its floorplan changes; gesture handlers read refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const pointFromEvent = (event: PointerEvent<HTMLDivElement>) => {
    const box = viewport.current!.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }
  const beginGesture = () => {
    const points = [...pointers.current.values()]
    gesture.current = points.length
      ? {
          view: current.current,
          center: points.length > 1 ? midpoint(points[0], points[1]) : points[0],
          distance: points.length > 1 ? distance(points[0], points[1]) : 0,
        }
      : null
  }
  const finishPointer = (event: PointerEvent<HTMLDivElement>, cancelled = false) => {
    if (!pointers.current.has(event.pointerId)) return
    if (!cancelled && !moved.current && pointers.current.size === 1 && onSelect) {
      const point = pointFromEvent(event),
        { width, height } = geometry(),
        v = current.current
      const x = ((point.x - v.x) / (width * v.scale)) * 100
      const y = ((point.y - v.y) / (height * v.scale)) * 100
      if (x >= 0 && x <= 100 && y >= 0 && y <= 100) onSelect({ x, y })
    }
    pointers.current.delete(event.pointerId)
    beginGesture()
  }
  const size = viewport.current ? geometry() : { width: 0, height: 0 }
  return (
    <div
      className={`relative overflow-hidden bg-[var(--brand-tint,#f4f7f1)] ${className}`}
      data-map-variant={variant}
    >
      <div
        ref={viewport}
        role="region"
        aria-label={t(onSelect ? 'map.pick' : 'map.zoomable')}
        tabIndex={0}
        className="absolute inset-0 touch-none select-none outline-offset-[-3px]"
        style={{ cursor: onSelect ? 'crosshair' : 'grab' }}
        onPointerDown={(event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return
          if (!pointers.current.size) moved.current = false
          pointers.current.set(event.pointerId, pointFromEvent(event))
          if (pointers.current.size > 1) moved.current = true
          ;(event.target as Element).setPointerCapture(event.pointerId)
          beginGesture()
        }}
        onPointerMove={(event) => {
          if (!pointers.current.has(event.pointerId) || !gesture.current) return
          pointers.current.set(event.pointerId, pointFromEvent(event))
          const points = [...pointers.current.values()],
            start = gesture.current
          const center = points.length > 1 ? midpoint(points[0], points[1]) : points[0]
          if (distance(center, start.center) > 4) moved.current = true
          if (!moved.current) return
          const scale =
            points.length > 1 && start.distance > 0
              ? clamp((start.view.scale * distance(points[0], points[1])) / start.distance, 1, 5)
              : start.view.scale
          apply({
            scale,
            x: center.x - ((start.center.x - start.view.x) * scale) / start.view.scale,
            y: center.y - ((start.center.y - start.view.y) * scale) / start.view.scale,
          })
        }}
        onPointerUp={(event) => finishPointer(event)}
        onPointerCancel={(event) => finishPointer(event, true)}
        onLostPointerCapture={(event) => finishPointer(event, true)}
        onClickCapture={(event) => {
          if (moved.current && event.detail > 0) {
            event.preventDefault()
            event.stopPropagation()
          }
        }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return
          const directions: Record<string, Point> = {
            ArrowLeft: { x: -1, y: 0 },
            ArrowRight: { x: 1, y: 0 },
            ArrowUp: { x: 0, y: -1 },
            ArrowDown: { x: 0, y: 1 },
          }
          const direction = directions[event.key]
          if (direction) {
            event.preventDefault()
            if (onSelect)
              onSelect({
                x: clamp((selectedPoint?.x ?? 50) + direction.x * 2, 0, 100),
                y: clamp((selectedPoint?.y ?? 50) + direction.y * 2, 0, 100),
              })
            else
              apply({
                ...current.current,
                x: current.current.x - direction.x * 40,
                y: current.current.y - direction.y * 40,
              })
          } else if (['+', '=', '-', 'Home'].includes(event.key)) {
            event.preventDefault()
            if (event.key === 'Home') reset()
            else zoom(event.key === '-' ? 1 / 1.4 : 1.4)
          }
        }}
      >
        <div
          className="absolute top-0 left-0"
          data-map-content
          style={{
            width: size.width * view.scale,
            height: size.height * view.scale,
            transform: `translate(${view.x}px, ${view.y}px)`,
          }}
        >
          <img
            src={floorplan.imageUrl}
            alt={t('map.alt')}
            draggable={false}
            className="block h-full w-full pointer-events-none"
          />
          {markers
            .filter((b) => b.position)
            .map((b) => (
              <div
                key={b.id}
                className="absolute"
                style={{ left: `${b.position!.x}%`, top: `${b.position!.y}%` }}
              >
                <Link
                  to={`/booths/${b.id}`}
                  draggable={false}
                  aria-label={t('map.locationOf', { name: b.name })}
                  className="absolute bottom-0 left-0 w-max -translate-x-1/2 rounded bg-brand px-2 py-1 text-xs font-bold text-white shadow"
                >
                  {b.name}
                </Link>
              </div>
            ))}
          {selectedPoint && (
            <span
              aria-label={t('map.selected')}
              className="absolute"
              style={{ left: `${selectedPoint.x}%`, top: `${selectedPoint.y}%` }}
            >
              <span className="absolute -translate-x-1/2 -translate-y-full text-brand-ink">
                <span className="block size-5 rounded-full border-[5px] border-white bg-brand shadow" />
                <span className="mx-auto block size-2 rotate-45 bg-brand -mt-1" />
              </span>
            </span>
          )}
        </div>
      </div>
      <div
        role="group"
        aria-label={t('map.zoomGroup')}
        className="absolute top-3 right-3 flex flex-col overflow-hidden rounded-xl bg-white text-brand-ink shadow-card"
      >
        <button
          type="button"
          aria-label={t('map.zoomIn')}
          disabled={view.scale >= 5}
          onClick={() => zoom(1.4)}
          className="size-10 text-2xl font-semibold disabled:text-gray-300"
        >
          +
        </button>
        <button
          type="button"
          aria-label={t('map.fit')}
          onClick={reset}
          className="h-9 min-w-10 border-y border-gray-100 px-1 text-[11px] font-semibold"
        >
          {Math.round(view.scale * 100)}%
        </button>
        <button
          type="button"
          aria-label={t('map.zoomOut')}
          disabled={view.scale <= 1}
          onClick={() => zoom(1 / 1.4)}
          className="size-10 text-2xl font-semibold disabled:text-gray-300"
        >
          −
        </button>
      </div>
    </div>
  )
}
