import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  CloudLightning,
  CloudRain,
  Compass,
  Droplets,
  FileSearch,
  Flame,
  LayoutDashboard,
  Map as MapIcon,
  Mountain,
  Target,
  Waves,
} from 'lucide-react';
import { COMMAND_CENTRE_NAV, type NavRouteId } from '../navigation/routes';

const ICONS: Record<NavRouteId, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  'live-map': MapIcon,
  'geographical-intelligence': Compass,
  'evidence-reports': FileSearch,
  analytics: BarChart3,
  'dam-break': Waves,
  'flash-flood': CloudLightning,
  heatwave: Flame,
  'rainfall-ews': CloudRain,
  'urban-flood': Droplets,
  landslide: Mountain,
  'disaster-intelligence': Target,
};

export interface SidebarNavigationProps {
  activeRoute: NavRouteId;
  collapsed: boolean;
  onSelectRoute: (route: NavRouteId) => void;
  onToggleCollapse: () => void;
}

export function SidebarNavigation({
  activeRoute,
  collapsed,
  onSelectRoute,
  onToggleCollapse,
}: SidebarNavigationProps) {
  return (
    <aside
      aria-label="Primary Command Centre Navigation"
      className={`flex flex-col border-r border-line bg-deep/95 backdrop-blur-xl transition-all duration-150 ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      <div className="flex items-center justify-between border-b border-line px-3.5 py-3">
        {!collapsed && (
          <span className="text-[11px] font-semibold tracking-wider text-dusk uppercase">
            Command Modules
          </span>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="rounded-full border border-transparent p-1.5 text-mist transition hover:border-line hover:bg-fill hover:text-paper focus:outline-none"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <nav className="scroller flex-1 space-y-1 overflow-y-auto p-2.5">
        {COMMAND_CENTRE_NAV.map((item) => {
          const Icon = ICONS[item.id];
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectRoute(item.id)}
              title={collapsed ? item.label : undefined}
              aria-current={active ? 'page' : undefined}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] transition ${
                active
                  ? 'border border-signal/50 bg-signal/16 font-semibold text-paper shadow-[0_0_18px_rgb(72_168_255/0.14)]'
                  : 'border border-transparent font-medium text-mist hover:border-line hover:bg-fill hover:text-paper'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? 'text-signal' : 'text-dusk'}`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>
              {!collapsed && !item.implementedInP04 && item.plannedPrompt && (
                <span className="ml-1 shrink-0 rounded-full border border-line bg-fill px-2 py-0.5 text-[10px] font-medium text-mist">
                  {item.plannedPrompt}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
