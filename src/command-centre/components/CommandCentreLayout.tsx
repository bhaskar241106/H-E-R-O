import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AuthenticatedUserContext, TrinetraApiClient } from '@trinetra/api-client';
import { COMMAND_CENTRE_NAV, type NavRouteId } from '../navigation/routes';
import { SidebarNavigation } from './SidebarNavigation';
import { TopNavigation } from './TopNavigation';
import type { NotificationItem } from './NotificationPanel';

export interface CommandCentreLayoutProps {
  activeRoute: NavRouteId;
  user: AuthenticatedUserContext;
  apiClient: TrinetraApiClient | null;
  notifications: NotificationItem[];
  realtimeStatus: 'connected' | 'disconnected';
  desktopAlertsEnabled: boolean;
  desktopPermission: NotificationPermission | 'unsupported';
  lastPollAt: string | null;
  pollingNow: boolean;
  onSelectRoute: (route: NavRouteId) => void;
  onMarkAllNotificationsRead: () => void;
  onToggleDesktopAlerts: () => void;
  onRefreshNotifications: () => void;
  onSignOut: () => void;
  onBackToStory?: (() => void) | undefined;
  onNavigateToGeography?: ((unitName: string, level: string) => void) | undefined;
  children: ReactNode;
}

export function CommandCentreLayout({
  activeRoute,
  user,
  apiClient,
  notifications,
  realtimeStatus,
  desktopAlertsEnabled,
  desktopPermission,
  lastPollAt,
  pollingNow,
  onSelectRoute,
  onMarkAllNotificationsRead,
  onToggleDesktopAlerts,
  onRefreshNotifications,
  onSignOut,
  onBackToStory,
  onNavigateToGeography,
  children,
}: CommandCentreLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [activeRoute]);

  const currentNav = COMMAND_CENTRE_NAV.find((n) => n.id === activeRoute);

  return (
    <div
      data-lenis-prevent
      className="trinetra-command-shell flex h-screen w-screen flex-col overflow-hidden bg-ink text-paper"
    >
      <TopNavigation
        pageTitle={currentNav?.label ?? 'Overview'}
        user={user}
        apiClient={apiClient}
        notifications={notifications}
        notificationsOpen={notificationsOpen}
        realtimeStatus={realtimeStatus}
        desktopAlertsEnabled={desktopAlertsEnabled}
        desktopPermission={desktopPermission}
        lastPollAt={lastPollAt}
        pollingNow={pollingNow}
        onToggleNotifications={() => setNotificationsOpen((o) => !o)}
        onMarkAllNotificationsRead={onMarkAllNotificationsRead}
        onToggleDesktopAlerts={onToggleDesktopAlerts}
        onRefreshNotifications={onRefreshNotifications}
        onSignOut={onSignOut}
        onBackToStory={onBackToStory}
        onToggleMobileMenu={() => setMobileNavOpen((o) => !o)}
        onNavigateToGeography={onNavigateToGeography}
      />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className={`${mobileNavOpen ? 'absolute inset-y-0 left-0 z-40 flex' : 'hidden'} lg:flex`}>
          <SidebarNavigation
            activeRoute={activeRoute}
            collapsed={sidebarCollapsed}
            onSelectRoute={(route) => {
              onSelectRoute(route);
              setMobileNavOpen(false);
            }}
            onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          />
        </div>

        <main
          ref={mainRef}
          data-lenis-prevent
          className="trinetra-hero-grid scroller min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 lg:p-6"
        >
          {children}
        </main>
      </div>

      {/* Subtle spectrum accent hairline matching the Globe Hero CTA */}
      <div
        className="h-[2px] w-full shrink-0 opacity-75"
        style={{
          background: 'linear-gradient(90deg, #1fd6c4, #3f9ff2 18%, #7d5cff 38%, #f01fb4 60%, #ff6f59 82%, #ffd24a)',
        }}
        aria-hidden="true"
      />
    </div>
  );
}
