import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { prepareImage } from '@/features/capture/image'
import { ingestImage } from '@/features/capture/pipeline'

/** Pick a screenshot, store it, then open its result screen. Used by Home and the screenshot screen. */
export function useScreenshotPicker() {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [preparing, setPreparing] = useState(false)
  const [error, setError] = useState<string>()

  async function add(file: Blob) {
    setError(undefined)
    setPreparing(true)
    try {
      const id = await ingestImage(await prepareImage(file))
      navigate(`/screenshot/${id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that image.')
    } finally {
      setPreparing(false)
    }
  }

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0]
        if (f) void add(f)
        e.target.value = ''
      }}
    />
  )
  return { open: () => inputRef.current?.click(), add, input, preparing, error }
}

