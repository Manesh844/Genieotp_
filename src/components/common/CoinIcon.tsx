
import Image from 'next/image';
import type { ComponentProps } from 'react';

interface CoinIconProps extends Omit<ComponentProps<typeof Image>, 'src' | 'width' | 'height' | 'alt'> {
  size?: number;
}

export default function CoinIcon({ className, size = 20, ...props }: CoinIconProps) {
  return (
    <div style={{ width: size, height: size }} className={className}>
      <Image
        src="/images/coin.png"
        alt="Coin"
        width={size}
        height={size}
        className="object-contain inline-block" // Ensures the image scales nicely within the div
        {...props} // Spread remaining props, though Image has its own specific ones
      />
    </div>
  );
}
