import { useState } from 'react';
import { ArrowLeft, ChevronDown, LogOut, User } from 'lucide-react';
import type { AuthenticatedUserContext } from '@trinetra/api-client';

export interface UserProfileMenuProps {
  user: AuthenticatedUserContext;
  onSignOut: () => void;
  onBackToStory?: (() => void) | undefined;
}

const ROLE_LABELS: Record<string, string> = {
  state_admin: 'State Admin',
  command_operator: 'Command Operator',
  field_officer: 'Field Officer',
  analyst: 'Analyst',
  observer: 'Observer (Read-Only)',
};

export function UserProfileMenu({ user, onSignOut, onBackToStory }: UserProfileMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-line bg-fill px-3 py-1.5 text-left text-xs transition hover:bg-chip focus:outline-none"
      >
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-signal/20 text-signal">
          <User className="h-3.5 w-3.5" />
        </div>
        <div className="hidden sm:block">
          <p className="text-[12px] font-semibold leading-tight text-paper">{user.fullName}</p>
          <p className="text-[10px] leading-tight text-mist">
            {ROLE_LABELS[user.primaryRole] ?? user.primaryRole}
          </p>
        </div>
        <ChevronDown className="h-3.5 w-3.5 text-mist" />
      </button>

      {open && (
        <div
          role="menu"
          className="sheet absolute right-0 z-50 mt-2 w-56 !rounded-2xl p-2.5 text-xs"
        >
          <div className="border-b border-line px-2 py-2">
            <p className="font-semibold text-paper">{user.fullName}</p>
            <p className="mt-0.5 text-[11px] font-medium text-signal">
              Role: {ROLE_LABELS[user.primaryRole] ?? user.primaryRole}
            </p>
          </div>
          {onBackToStory && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onBackToStory();
              }}
              className="mt-1.5 flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-medium text-paper transition hover:bg-fill"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-signal" />
              <span>Return to Globe Story</span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-medium text-lost-t transition hover:bg-lost/12"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      )}
    </div>
  );
}
