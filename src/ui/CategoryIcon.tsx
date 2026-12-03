import { ArrowLeftRight, CircleEllipsis, type LucideIcon } from 'lucide-react'
import { CATEGORY_ICONS, type CategoryIconName } from './categoryIcons'

export function CategoryIcon({ name, className }: { name: string | undefined; className?: string }) {
  const Icon: LucideIcon = name === 'transfer' ? ArrowLeftRight : (CATEGORY_ICONS[name as CategoryIconName] ?? CircleEllipsis)
  return <Icon className={className} aria-hidden strokeWidth={2.25} />
}
