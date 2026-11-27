import { ICONES } from './icones'

interface IconProps {
  name: string
  size?: number
  className?: string
  strokeWidth?: number
}

export function Icon({ name, size = 14, className, strokeWidth = 2 }: IconProps) {
  const C = ICONES[name]
  if (!C) return null
  return <C size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />
}
