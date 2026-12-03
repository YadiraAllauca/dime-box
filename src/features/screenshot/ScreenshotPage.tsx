import { ImagePlus, Loader2 } from 'lucide-react'
import { useEffect } from 'react'
import { useParams } from 'react-router'
import { useSettings } from '@/db/settings'
import { Analyzing, CaptureOutcome } from '@/features/capture/CaptureOutcome'
import { imageFromClipboard } from '@/features/capture/image'
import { Screen } from '@/ui/primitives'
import { useScreenshotPicker } from './useScreenshotPicker'

/** `/screenshot` (shortcut) and `/screenshot/:id` (result). */
export function ScreenshotPage() {
  const { id } = useParams()
  const settings = useSettings()
  const picker = useScreenshotPicker()
  const { add } = picker

  // Pasting an image anywhere on this screen works too.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = imageFromClipboard(e)
      if (file) {
        e.preventDefault()
        void add(file)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [add])

  return (
    <Screen back title="Screenshot">
      {picker.input}
      <button
        type="button"
        onClick={picker.open}
        disabled={picker.preparing}
        className="flex w-full items-center gap-4 rounded-card bg-gain-soft p-5 text-left active:scale-[0.99] disabled:opacity-70"
      >
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-surface">
          {picker.preparing ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-6" />}
        </span>
        <span>
          <span className="block text-lg font-semibold">{id ? 'Add another screenshot' : 'Choose a screenshot'}</span>
          <span className="block text-sm">A notification, a receipt or your bank's movements list.</span>
        </span>
      </button>
      {picker.error && <p role="alert" className="mt-4 text-sm font-medium text-loss">{picker.error}</p>}
      {picker.preparing && <Analyzing detail="Preparing your screenshot" />}
      {!picker.preparing && id && <CaptureOutcome key={id} id={id} working="Reading your screenshot" />}
      {!settings.anthropicApiKey && (
        <p className="mt-6 text-sm text-muted">Add your Anthropic API key in Settings so screenshots are read automatically.</p>
      )}
    </Screen>
  )
}
