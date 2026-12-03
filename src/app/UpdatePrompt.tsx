import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '@/ui/primitives'

/** Shown when a new version of the app has been downloaded. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null
  return (
    <output className="fixed inset-x-4 bottom-28 z-30 mx-auto flex max-w-[448px] items-center gap-3 rounded-tile bg-ink p-3 pl-5 text-white">
      <span className="flex-1 text-sm">A new version is ready.</span>
      <Button variant="ghost" className="h-10 border-white/20 bg-transparent px-3 text-white" onClick={() => setNeedRefresh(false)}>
        Later
      </Button>
      <Button variant="gain" className="h-10 px-4" onClick={() => updateServiceWorker(true)}>
        Update
      </Button>
    </output>
  )
}
