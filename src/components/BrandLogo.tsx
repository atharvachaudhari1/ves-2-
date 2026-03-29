import { brandLogoUrl } from '../lib/brandAsset'

type BrandLogoProps = {
  className?: string
  width?: number
  height?: number
}

/** Square ARKAA / VerifEye mark — decorative when paired with brand text (empty alt). */
export function BrandLogo({ className, width = 44, height = 44 }: BrandLogoProps) {
  return (
    <img
      className={className}
      src={brandLogoUrl()}
      alt=""
      width={width}
      height={height}
      decoding="async"
    />
  )
}
