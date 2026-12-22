import { Spinner } from '@effectiveai/ui';
import { type PageRef, usePageImage } from '../../../lib/comparisons';

interface PageImageProps extends PageRef {
  alt: string;
  className?: string;
}

/** One rendered page. The placeholder keeps a Letter page's shape while the image loads. */
export function PageImage({ alt, className = '', ...ref }: PageImageProps) {
  const { data: src, isError } = usePageImage(ref);
  if (src) {
    return <img src={src} alt={alt} className={`block w-full ${className}`} draggable={false} />;
  }
  return (
    <div className="flex aspect-[8.5/11] w-full items-center justify-center text-sm text-neutral-500">
      {isError ? "Couldn't load this page" : <Spinner className="size-6" />}
    </div>
  );
}
