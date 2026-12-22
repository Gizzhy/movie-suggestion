'use client';

import { useEffect, useRef } from 'react';

/**
 * The reveal. The room dims, a projector beam sweeps across, and the results
 * are there when it clears.
 *
 * Three rules it has to keep:
 *
 *  - At most 1.5s. The duration lives in `--reveal-ms` in globals.css so the
 *    keyframes and the timer here cannot drift apart; this component reads it
 *    back rather than restating it.
 *  - Skippable. Any key, any click, or the Skip button ends it at once. The
 *    button is focused on mount, so a keyboard user's first Tab-free keystroke
 *    lands somewhere sensible and Escape is not the only way out.
 *  - Off entirely for prefers-reduced-motion. The caller checks the same query
 *    and never mounts this, so there is no flash of overlay to escape from.
 *
 * The overlay is inert to assistive technology: the results underneath are
 * already in the DOM and already announced. Someone on a screen reader should
 * not have to sit through a light show to hear them.
 */

/** Falls back to the stylesheet's value if the property cannot be read. */
const FALLBACK_MS = 1250;
export const MAX_REVEAL_MS = 1500;

function revealDuration(el: Element | null): number {
  if (!el) return FALLBACK_MS;
  const raw = getComputedStyle(el).getPropertyValue('--reveal-ms').trim();
  const ms = raw.endsWith('ms')
    ? Number.parseFloat(raw)
    : raw.endsWith('s')
      ? Number.parseFloat(raw) * 1000
      : Number.NaN;
  if (!Number.isFinite(ms) || ms <= 0) return FALLBACK_MS;
  // A stylesheet edit must not be able to push the reveal past its budget.
  return Math.min(ms, MAX_REVEAL_MS);
}

export interface RevealProps {
  /** Called when the sweep finishes or is skipped. Fires exactly once. */
  onDone: () => void;
}

export default function Reveal({ onDone }: RevealProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  // onDone may be a fresh closure on every render; the timer effect must not
  // restart because of that, so it is read through a ref. The ref is synced in
  // its own effect rather than during render — a render may be thrown away,
  // and writing to a ref in one that is discarded is how you end up calling a
  // stale callback.
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      done.current();
    };

    const timer = window.setTimeout(finish, revealDuration(rootRef.current));
    const onKey = () => finish();
    const onPointer = () => finish();
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    skipRef.current?.focus();

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="fixed inset-0 z-50 overflow-hidden"
    >
      <div className="reveal-scrim absolute inset-0" />
      {/* Wider than the viewport so the wedge is never seen to start or stop. */}
      <div className="reveal-beam absolute -inset-y-1/2 -left-1/2 w-[85%]" />
      <div className="reveal-dust absolute inset-0" />
      <button
        ref={skipRef}
        type="button"
        onClick={() => done.current()}
        className="absolute bottom-6 right-5 rounded-full border border-cream/30 bg-shell-base/70 px-4 py-2 font-body text-xs uppercase tracking-[0.18em] text-cream-muted transition hover:border-cream/60 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee sm:bottom-8 sm:right-8"
      >
        Skip
      </button>
    </div>
  );
}
