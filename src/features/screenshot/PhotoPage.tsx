import { Camera, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { prepareImage } from '@/features/capture/image'
import { ingestImage } from '@/features/capture/pipeline'
import { Button, Screen } from '@/ui/primitives'
import { useScreenshotPicker } from './useScreenshotPicker'

/**
 * In-app camera for the "Take a photo" shortcut: the viewfinder starts as soon
 * as the screen opens (a file input could only open the system camera after a tap).
 */
export function PhotoPage() {
  const navigate = useNavigate()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'starting' | 'live' | 'unavailable'>('starting')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const fallback = useScreenshotPicker()

  useEffect(() => {
    let stream: MediaStream | undefined
    let cancelled = false
    if (!navigator.mediaDevices?.getUserMedia) {
      queueMicrotask(() => setState('unavailable'))
      return
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        stream = s
        const v = videoRef.current
        if (v) {
          v.srcObject = s
          void v.play()
        }
        setState('live')
      })
      .catch(() => {
        if (!cancelled) setState('unavailable')
      })
    return () => {
      cancelled = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  async function shoot() {
    const v = videoRef.current
    if (!v || !v.videoWidth) return
    setBusy(true)
    setError(undefined)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = v.videoWidth
      canvas.height = v.videoHeight
      canvas.getContext('2d')?.drawImage(v, 0, 0)
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.92))
      if (!blob) throw new Error('Could not take the photo.')
      const id = await ingestImage(await prepareImage(blob), 'photo')
      navigate(`/screenshot/${id}`, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not take the photo.')
      setBusy(false)
    }
  }

  if (state === 'unavailable') {
    return (
      <Screen back title="Take a photo">
        {fallback.input}
        <p className="text-sm text-muted">
          The camera couldn't start here. Allow camera access for Dime Box, or use your phone's camera:
        </p>
        <Button variant="gain" className="mt-4 w-full" onClick={fallback.openCamera} disabled={fallback.preparing}>
          {fallback.preparing ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />} Open camera
        </Button>
        {fallback.error && <p role="alert" className="mt-4 text-sm font-medium text-loss">{fallback.error}</p>}
      </Screen>
    )
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-ink pt-[env(safe-area-inset-top)] text-white">
      <div className="flex items-center justify-between p-5">
        <button type="button" onClick={() => navigate('/', { replace: true })} className="rounded-full bg-white/15 px-4 py-2 text-sm font-semibold">
          Close
        </button>
        <p className="text-sm text-white/80">Fit the receipt or screen in the frame</p>
      </div>
      <div className="relative min-h-0 flex-1">
        <video ref={videoRef} playsInline muted className="absolute inset-0 size-full object-cover" aria-label="Camera viewfinder" />
        {state === 'starting' && (
          <p className="absolute inset-0 grid place-items-center text-white/80"><Loader2 className="size-8 animate-spin" /></p>
        )}
      </div>
      <div className="flex flex-col items-center gap-3 p-6 pb-safe">
        {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
        <button
          type="button"
          onClick={shoot}
          disabled={state !== 'live' || busy}
          aria-label="Take photo"
          className="grid size-20 place-items-center rounded-full border-4 border-white bg-gain-soft text-ink disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-8 animate-spin" /> : <Camera className="size-8" />}
        </button>
      </div>
    </div>
  )
}
