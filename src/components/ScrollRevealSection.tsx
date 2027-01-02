import { useRef, type ReactNode } from 'react';
import { useScrollReveal } from '../hooks/useMotion';

interface ScrollRevealSectionProps {
  id: string;
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
}

export function ScrollRevealSection({
  id,
  ariaLabel,
  className = '',
  children,
}: ScrollRevealSectionProps) {
  const ref = useRef<HTMLElement | null>(null);
  const revealed = useScrollReveal(ref);

  return (
    <section
      ref={ref}
      id={id}
      aria-label={ariaLabel}
      className={`scroll-reveal-section scroll-mt-32 lg:scroll-mt-20 ${
        revealed ? 'is-revealed' : ''
      } ${className}`}
    >
      {children}
    </section>
  );
}
