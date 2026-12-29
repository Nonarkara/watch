// The live camera. It opens on a tap, takes the picture once the view holds still, and
// closes. Frames stay in this tab: only the captured square is handed back.
import { useEffect, useRef, useState } from 'react'

const TICK = 150 // ms between looks
const STILL = 10 // looks in a row that must match, about a second and a half
const GRID = 24

export function Viewfinder({ onPhoto, onFail, onClose }: { onPhoto: (photo: Blob) => void; onFail: (why: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const shoot = useRef<() => void>(() => {})
  const [live, setLive] = useState(false)
  const [held, setHeld] = useState(0)
  const done = useRef({ onPhoto, onFail, onClose })
  useEffect(() => { done.current = { onPhoto, onFail, onClose } })

  useEffect(() => {
    let stream: MediaStream | undefined, timer = 0, closed = false, gone = false
    const el = video.current!
    const close = () => { closed = true; clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()) }

    /** the square the visitor sees, at the size asked for */
    const square = (size: number) => {
      const side = Math.min(el.videoWidth, el.videoHeight)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size || side
      const ctx = canvas.getContext('2d', { willReadFrequently: !!size })!
      ctx.drawImage(el, (el.videoWidth - side) / 2, (el.videoHeight - side) / 2, side, side, 0, 0, canvas.width, canvas.height)
      return { canvas, ctx }
    }
    shoot.current = () => {
      if (closed || !el.videoWidth) return
      const { canvas } = square(0)
      close()
      canvas.toBlob((b) => gone ? undefined : b ? done.current.onPhoto(b) : done.current.onFail('The picture did not save. Try again, or upload one.'), 'image/jpeg', 0.92)
    }

    let before: number[] | null = null, still = 0, stirred = false
    const look = () => {
      if (!el.videoWidth) return
      const { data } = square(GRID).ctx.getImageData(0, 0, GRID, GRID)
      const now = Array.from({ length: GRID * GRID }, (_, i) => (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3)
      const mean = now.reduce((a, b) => a + b) / now.length
      const spread = Math.sqrt(now.reduce((a, b) => a + (b - mean) ** 2, 0) / now.length)
      const moved = before ? now.reduce((a, b, i) => a + Math.abs(b - before![i]), 0) / now.length : 99
      if (before && moved >= 5) stirred = true
      before = now
      // ponytail: "something moved in, then held still, and it is not a blank wall" is all it checks;
      // the identifier says if it is not a watch
      still = stirred && moved < 5 && spread > 12 ? still + 1 : 0
      setHeld(still / STILL)
      if (still >= STILL) shoot.current()
    }

    const open = navigator.mediaDevices?.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } } })
      ?? Promise.reject(new Error('no camera API'))
    open.then(async (s) => {
      stream = s
      if (closed) return close()
      el.srcObject = s
      await el.play()
      if (closed) return
      setLive(true)
      timer = window.setInterval(look, TICK)
    }).catch((e) => {
      if (closed) return
      close()
      done.current.onFail(e?.name === 'NotAllowedError'
        ? 'The camera is blocked for this site. Allow it in your browser, or upload a photo.'
        : 'We could not open a camera here. Upload a photo instead.')
    })
    const hide = () => { if (document.hidden && stream) done.current.onClose() }
    document.addEventListener('visibilitychange', hide)
    return () => { gone = true; close(); document.removeEventListener('visibilitychange', hide) }
  }, [])

  return (
    <>
      <div className="lens">
        <video ref={video} className="lens-view" muted playsInline aria-label="Live camera" />
        <Ring held={held} live />
        <p className="lens-say" role="status">{!live ? 'Opening the camera…' : held > 0.2 ? 'Hold still…' : 'Fill the ring with the dial'}</p>
      </div>
      <div className="lens-bar">
        <button type="button" className="btn lens-open lens-shoot" autoFocus aria-disabled={!live} onClick={() => shoot.current()}>TAKE IT NOW</button>
        <button type="button" className="btn secondary lens-close" onClick={onClose}>CLOSE THE CAMERA</button>
      </div>
    </>
  )
}

/** where the dial goes: twelve marks, a centre pip when aiming, and an arc that fills while you hold still */
export function Ring({ held = 0, live = false }: { held?: number; live?: boolean }) {
  return (
    <svg className="lens-ring" viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="88" />
      {live && <circle className="lens-pip" cx="100" cy="100" r="2" />}
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
        <line key={deg} x1="100" y1="16" x2="100" y2={deg % 90 ? 21 : 27} transform={`rotate(${deg} 100 100)`} />
      ))}
      {held > 0 && <circle className="lens-held" cx="100" cy="100" r="88" pathLength={1} strokeDasharray={`${Math.min(held, 1)} 1`} transform="rotate(-90 100 100)" />}
    </svg>
  )
}
