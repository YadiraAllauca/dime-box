import { useSyncExternalStore } from 'react'
import { classifying } from './pipeline'

/** True while Claude is analyzing this capture. */
export function useClassifying(id: string | undefined): boolean {
  return useSyncExternalStore(classifying.subscribe, () => (id ? classifying.has(id) : false))
}
