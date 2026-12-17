'use client';

import type { ComponentProps, KeyboardEvent } from 'react';
import { cn } from '../cn.js';

const TARGET_BY_KEY: Record<string, (index: number, count: number) => number> =
  {
    ArrowRight: (index, count) => (index + 1) % count,
    ArrowLeft: (index, count) => (index - 1 + count) % count,
    Home: () => 0,
    End: (_index, count) => count - 1,
  };

const selectByKey = (event: KeyboardEvent<HTMLDivElement>) => {
  const move = TARGET_BY_KEY[event.key];
  const tabs = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(
      '[role="tab"]:not(:disabled)',
    ),
  ];
  const index = tabs.indexOf(event.target as HTMLElement);
  if (!move || index === -1) {
    return;
  }
  event.preventDefault();
  const next = tabs[move(index, tabs.length)];
  next.focus();
  next.click();
};

export const TabList = ({
  className,
  ...props
}: Omit<ComponentProps<'div'>, 'role' | 'onKeyDown'>) => (
  <div
    role="tablist"
    className={cn('flex gap-1', className)}
    onKeyDown={selectByKey}
    {...props}
  />
);
