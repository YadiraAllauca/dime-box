import { Camera, ImagePlus, Loader2 } from 'lucide-react'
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
    <Screen back title="Photo or screenshot">
      {picker.input}
      <div className="grid gap-2.5">
        <BigOption
          onClick={picker.openCamera}
          disabled={picker.preparing}
          icon={<Camera className="size-6" />}
          title="Take a photo"
          detail="A receipt, a ticket or another screen."
          className="bg-gain-soft"
        />
        <BigOption
          onClick={picker.open}
          disabled={picker.preparing}
          icon={picker.preparing ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-6" />}
          title={id ? 'Add another screenshot' : 'Choose a screenshot'}
          detail="A notification or your bank's movements list."
          className="bg-surface"
        />
      </div>
      {picker.error && <p role="alert" className="mt-4 text-sm font-medium text-loss">{picker.error}</p>}
      {picker.preparing && <Analyzing detail="Preparing your image" />}
      {!picker.preparing && id && <CaptureOutcome key={id} id={id} working="Reading your image" />}
      {!settings.anthropicApiKey && (
        <p className="mt-6 text-sm text-muted">Add your Anthropic API key in Settings so photos and screenshots are read automatically.</p>
      )}
    </Screen>
  )
}

function BigOption(props: { onClick: () => void; disabled: boolean; icon: React.ReactNode; title: string; detail: string; className: string }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      className={`flex w-full items-center gap-4 rounded-card p-5 text-left active:scale-[0.99] disabled:opacity-70 ${props.className}`}
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-full bg-paper">{props.icon}</span>
      <span>
        <span className="block text-lg font-semibold">{props.title}</span>
        <span className="block text-sm text-muted">{props.detail}</span>
      </span>
    </button>
  )
}
