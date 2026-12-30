import React, { useEffect, useRef, useState } from 'react';
import { animate } from 'animejs';

export function AnimatedNumber({ value, decimals = 2, prefix = '', suffix = '', className = '' }) {
  const [display, setDisplay] = useState(value);
  const objRef = useRef({ val: Number(value) || 0 });

  useEffect(() => {
    const target = Number(value);
    if (isNaN(target)) {
      setDisplay(value);
      return;
    }

    const anim = animate(objRef.current, {
      val: target,
      duration: 680,
      ease: 'outExpo',
      onUpdate: () => {
        setDisplay(objRef.current.val);
      }
    });

    return () => {
      if (anim && typeof anim.pause === 'function') anim.pause();
    };
  }, [value]);

  const num = Number(display);
  const formatted = isNaN(num) ? display : `${prefix}${num.toFixed(decimals)}${suffix}`;

  return <span className={`font-mono-tabular ${className}`}>{formatted}</span>;
}
