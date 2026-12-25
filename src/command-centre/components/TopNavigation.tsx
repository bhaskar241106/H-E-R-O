import { ArrowLeft, Menu } from 'lucide-react';
import type { AuthenticatedUserContext, TrinetraApiClient } from '@trinetra/api-client';
import { Logo, ThemeToggle } from '../../ui/bits';
import { GlobalSearch } from './GlobalSearch';
import { NotificationPanel, type NotificationItem } from './NotificationPanel';
import { UserProfileMenu } from './UserProfileMenu';

export interface TopNavigationProps {
  pageTitle: string;
  user: AuthenticatedUserContext;
  apiClient: TrinetraApiClient | null;
  notifications: NotificationItem[];
  notificationsOpen: boolean;
  realtimeStatus: 'connected' | 'disconnected';
  desktopAlertsEnabled: boolean;
  desktopPermission: NotificationPermission | 'unsupported';
  lastPollAt: string | null;
  pollingNow: boolean;
  onToggleNotifications: () => void;
  onMarkAllNotificationsRead: () => void;
  onToggleDesktopAlerts: () => void;
  onRefreshNotifications: () => void;
  onSignOut: () => void;
  onBackToStory?: (() => void) | undefined;
  onToggleMobileMenu?: (() => void) | undefined;
  onNavigateToGeography?: ((unitName: string, level: string) => void) | undefined;
}

export function TopNavigation({
  pageTitle,
  user,
  apiClient,
  notifications,
  notificationsOpen,
  realtimeStatus,
  desktopAlertsEnabled,
  desktopPermission,
  lastPollAt,
  pollingNow,
  onToggleNotifications,
  onMarkAllNotificationsRead,
  onToggleDesktopAlerts,
  onRefreshNotifications,
  onSignOut,
  onBackToStory,
  onToggleMobileMenu,
  onNavigateToGeography,
}: TopNavigationProps) {
  return (
    <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line bg-deep/90 px-4 backdrop-blur-xl">
      <div className="flex min-w-0 items-center gap-3">
        {onToggleMobileMenu && (
          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-label="Toggle navigation menu"
            className="rounded-full border border-line bg-fill p-2 text-paper transition hover:bg-chip lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          onClick={onBackToStory}
          className="flex shrink-0 items-center rounded-full py-1 text-left transition-opacity hover:opacity-85"
          title="Return to TriNetra Globe Story"
        >
          <Logo className="text-[1.25rem]" />
        </button>
        <span className="hidden h-6 w-px shrink-0 bg-line sm:inline-block" aria-hidden="true" />
        <div className="hidden min-w-0 sm:block">
          <h1 className="truncate font-display text-[15px] font-semibold leading-tight text-paper">
            {pageTitle}
          </h1>
          <p className="truncate text-[10px] font-medium tracking-wide text-mist">
            Command Centre
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {onBackToStory && (
          <button
            type="button"
            onClick={onBackToStory}
            className="bar-cta hidden !h-8 !px-3.5 !text-[12px] whitespace-nowrap md:inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Globe Story</span>
          </button>
        )}
        <ThemeToggle className="!h-8 !w-8 border border-line bg-fill" />
        <GlobalSearch apiClient={apiClient} onNavigateToGeography={onNavigateToGeography} />
        <NotificationPanel
          open={notificationsOpen}
          notifications={notifications}
          realtimeStatus={realtimeStatus}
          desktopAlertsEnabled={desktopAlertsEnabled}
          desktopPermission={desktopPermission}
          lastPollAt={lastPollAt}
          pollingNow={pollingNow}
          onToggleOpen={onToggleNotifications}
          onMarkAllRead={onMarkAllNotificationsRead}
          onToggleDesktopAlerts={onToggleDesktopAlerts}
          onRefreshNow={onRefreshNotifications}
        />
        <UserProfileMenu user={user} onSignOut={onSignOut} onBackToStory={onBackToStory} />
      </div>
    </header>
  );
}
