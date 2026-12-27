import Image from 'next/image';

export function FolixLogo({ width = 99 }: { width?: number }) {
  const height = Math.round(width * 291 / 799);
  return <>
    <Image src="/folix-logo-light.png" alt="Folix" width={width} height={height} className="folix-logo-light" unoptimized />
    <Image src="/folix-logo-dark.png" alt="Folix" width={width} height={height} className="folix-logo-dark" unoptimized />
  </>;
}
