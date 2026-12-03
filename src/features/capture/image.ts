import type { CaptureImage } from '@/domain/types'

/** Longest edge sent to Claude; larger images are downscaled by the API anyway. */
const MAX_EDGE = 1568

/** Downscale and re-encode a screenshot on the device, ready to store and send. */
export async function prepareImage(file: Blob): Promise<CaptureImage> {
  if (!file.type.startsWith('image/')) throw new Error('That file is not an image.')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Could not read the image.')
  g.fillStyle = '#fff'
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.85))
  if (!blob) throw new Error('Could not read the image.')
  return { mediaType: 'image/jpeg', data: await toBase64(blob) }
}

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

/** First image in a paste event, if any. */
export function imageFromClipboard(e: ClipboardEvent | React.ClipboardEvent): File | undefined {
  const items = e.clipboardData?.items
  if (!items) return undefined
  for (const item of items) {
    if (item.kind === 'file' && item.type.startsWith('image/')) return item.getAsFile() ?? undefined
  }
  return undefined
}
