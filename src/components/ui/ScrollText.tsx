"use client";

import { useRef } from 'react';
import { motion, useScroll, useTransform, MotionValue } from 'framer-motion';

interface ScrollTextProps {
  children: string;
  className?: string;
  step?: number; // How fast the reveal happens
}

export const ScrollTextReveal = ({ children, className = "", step = 0.1 }: ScrollTextProps) => {
  const element_ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({
    target: element_ref,
    offset: ["start 0.9", "start 0.4"] // Start revealing when top of element enters 90% of viewport, finish at 40%
  });

  const words = children.split(" ");

  return (
    <p ref={element_ref} className={`flex flex-wrap gap-x-[0.3em] ${className}`}>
      {words.map((word, i) => {
        const start = i / words.length * step;
        const end = start + (1 / words.length);
        return (
          <ScrollWord key={i} progress={scrollYProgress} range={[start, end]}>
            {word}
          </ScrollWord>
        );
      })}
    </p>
  );
};

const ScrollWord = ({ children, progress, range }: { children: string, progress: MotionValue<number>, range: [number, number] }) => {
  const opacity = useTransform(progress, range, [0.1, 1]);
  const y = useTransform(progress, range, [20, 0]);
  const filter = useTransform(progress, range, ["blur(4px)", "blur(0px)"]);

  return (
    <span className="relative">
      <motion.span style={{ opacity, y, filter }} className="inline-block">
        {children}
      </motion.span>
    </span>
  );
};
