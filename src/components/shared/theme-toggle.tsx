'use client';

import { useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';

const emptySubscribe = () => () => {};

type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemeToggleProps {
  variant?: 'icon' | 'segmented';
  className?: string;
}

const MODES: { value: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
];

export function ThemeToggle({ variant = 'icon', className }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const activeTheme: ThemeMode =
    mounted && (theme === 'light' || theme === 'dark' || theme === 'system')
      ? theme
      : 'system';
  const isDark = mounted && resolvedTheme === 'dark';

  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label="Theme preference"
        className={cn(
          'inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5',
          className
        )}
      >
        {MODES.map(({ value, label, Icon }) => {
          const active = activeTheme === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={active}
              data-testid={`theme-option-${value}`}
              className={cn(
                'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
                active
                  ? 'bg-forest text-white'
                  : 'text-muted-foreground hover:bg-mint hover:text-foreground'
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  function handleCycle() {
    if (activeTheme === 'system') {
      setTheme(isDark ? 'light' : 'dark');
    } else if (activeTheme === 'dark') {
      setTheme('light');
    } else {
      setTheme('system');
    }
  }

  const label =
    activeTheme === 'system'
      ? `Theme: System (${isDark ? 'dark' : 'light'}). Click to switch to ${isDark ? 'light' : 'dark'} mode`
      : activeTheme === 'dark'
        ? 'Theme: Dark. Click to switch to light mode'
        : 'Theme: Light. Click to switch to system theme';

  return (
    <button
      type="button"
      onClick={handleCycle}
      aria-label={label}
      title={label}
      data-testid="theme-toggle"
      className={cn(
        'inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-mint',
        className
      )}
    >
      {activeTheme === 'system' ? (
        isDark ? (
          <Sun className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Moon className="h-4 w-4" aria-hidden="true" />
        )
      ) : activeTheme === 'dark' ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Monitor className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
