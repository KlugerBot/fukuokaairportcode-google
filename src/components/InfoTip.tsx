import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';

interface InfoTipProps {
  text: string;
  label?: string;
  align?: 'left' | 'right' | 'center';
}

interface TipPosition {
  top: number;
  left: number;
  placement: 'top' | 'bottom';
}

const TOOLTIP_WIDTH = 264;
const VIEWPORT_PADDING = 12;
const GAP = 8;

export const InfoTip: React.FC<InfoTipProps> = ({ text, label = 'Explanation', align = 'center' }) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<TipPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const tooltipRef = useRef<HTMLSpanElement | null>(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const tipHeight = tooltipRef.current?.offsetHeight ?? 84;
    const tipWidth = tooltipRef.current?.offsetWidth ?? TOOLTIP_WIDTH;

    let left =
      align === 'left'
        ? rect.left
        : align === 'right'
        ? rect.right - tipWidth
        : rect.left + rect.width / 2 - tipWidth / 2;

    left = Math.max(
      VIEWPORT_PADDING,
      Math.min(left, window.innerWidth - tipWidth - VIEWPORT_PADDING)
    );

    const spaceAbove = rect.top;
    const placement: 'top' | 'bottom' =
      spaceAbove >= tipHeight + GAP + VIEWPORT_PADDING ? 'top' : 'bottom';
    const top =
      placement === 'top'
        ? rect.top - tipHeight - GAP
        : Math.min(rect.bottom + GAP, window.innerHeight - tipHeight - VIEWPORT_PADDING);

    setPos({ top, left, placement });
  }, [align]);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    updatePosition();
  }, [open, updatePosition, text]);

  useEffect(() => {
    if (!open) return;
    const handleReposition = () => updatePosition();
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    return () => {
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [open, updatePosition]);

  return (
    <span
      className="relative inline-flex items-center align-middle ml-1"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label={label}
        className="text-slate-400 hover:text-blue-600 focus:outline-none focus-visible:text-blue-600 transition-colors cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            ref={tooltipRef}
            role="tooltip"
            style={
              pos
                ? { top: `${pos.top}px`, left: `${pos.left}px`, width: `${TOOLTIP_WIDTH}px` }
                : { top: '-9999px', left: '-9999px', width: `${TOOLTIP_WIDTH}px` }
            }
            className="fixed z-[9999] p-2.5 rounded-md bg-slate-900 text-slate-100 text-[11px] font-sans font-normal leading-relaxed shadow-xl border border-slate-700/80 pointer-events-none text-left whitespace-normal"
          >
            {text}
          </span>,
          document.body
        )}
    </span>
  );
};
