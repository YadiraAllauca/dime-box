import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { prepareImage } from '@/features/capture/image'
import { ingestImage } from '@/features/capture/pipeline'

/** Pick a screenshot or take a photo, store it, then open its result screen. Used by Home and the image screen. */
export function useScreenshotPicker() {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const [preparing, setPreparing] = useState(false)
  const [error, setError] = useState<string>()

  async function add(file: Blob, origin: 'screenshot' | 'photo' = 'screenshot') {
    setError(undefined)
    setPreparing(true)
    try {
      const id = await ingestImage(await prepareImage(file), origin)
      navigate(`/screenshot/${id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that image.')
    } finally {
      setPreparing(false)
    }
  }

  const fileInput = (ref: typeof inputRef, origin: 'screenshot' | 'photo') => (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      // Opens the rear camera directly on phones.
      {...(origin === 'photo' ? { capture: 'environment' as const } : {})}
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0]
        if (f) void add(f, origin)
        e.target.value = ''
      }}
    />
  )
  const input = (
    <>
      {fileInput(inputRef, 'screenshot')}
      {fileInput(cameraRef, 'photo')}
    </>
  )
  return { open: () => inputRef.current?.click(), openCamera: () => cameraRef.current?.click(), add, input, preparing, error }
}

