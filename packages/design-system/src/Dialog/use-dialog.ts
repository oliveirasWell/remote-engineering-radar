'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export const useDialog = (onClose: () => void) => {
  const ref = useRef<HTMLElement>(null);
  // Read during render: by the time effects run, an autofocused field has
  // already taken focus from the opener.
  const [opener] = useState(
    () => globalThis.document?.activeElement as HTMLElement | null,
  );

  // Without a field that focuses itself, the panel takes focus so Escape works
  // without opening a phone keyboard.
  useEffect(() => {
    const panel = ref.current;
    if (panel && !panel.contains(document.activeElement)) {
      panel.focus();
    }
    return () => opener?.focus();
  }, [opener]);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key !== 'Tab') {
      return;
    }

    const controls = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE),
    ];
    const [edge, target] = event.shiftKey
      ? [controls[0], controls.at(-1)]
      : [controls.at(-1), controls[0]];
    const { activeElement } = document;
    if (activeElement === edge || activeElement === event.currentTarget) {
      event.preventDefault();
      target?.focus();
    }
  };

  return { ref, onKeyDown };
};
