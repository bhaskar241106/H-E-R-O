export type NavRouteId =
  | 'overview'
  | 'live-map'
  | 'geographical-intelligence'
  | 'evidence-reports'
  | 'analytics'
  | 'dam-break'
  | 'flash-flood'
  | 'heatwave'
  | 'rainfall-ews'
  | 'urban-flood'
  | 'landslide'
  | 'disaster-intelligence';

export interface NavItemConfig {
  id: NavRouteId;
  label: string;
  implementedInP04: boolean;
  plannedPrompt?: string;
  description: string;
}

export const COMMAND_CENTRE_NAV: NavItemConfig[] = [
  {
    id: 'overview',
    label: 'Overview',
    implementedInP04: true,
    description: 'Andhra Pradesh statewide disaster situation summary, map, and recent activity.',
  },
  {
    id: 'live-map',
    label: 'Live Situation Map',
    implementedInP04: true,
    description: 'Full-canvas MapLibre GL JS situational map with layers and coordinates.',
  },
  {
    id: 'geographical-intelligence',
    label: 'Geographical Intelligence',
    implementedInP04: true,
    description: 'Andhra Pradesh District, Mandal, and Village navigation and inspection.',
  },
  {
    id: 'evidence-reports',
    label: 'Evidence Inspection',
    implementedInP04: true,
    description: 'Multimodal evidence gallery, private signed media, and verification history.',
  },
  {
    id: 'analytics',
    label: 'Analytics & Reports',
    implementedInP04: true,
    description: 'Statewide analytics, date-range filtering, CSV export, and print reporting.',
  },
  {
    id: 'dam-break',
    label: 'Dam Break & Inundation',
    implementedInP04: true,
    description: 'Reservoir breach scenarios, downstream inundation & evacuation zones.',
  },
  {
    id: 'flash-flood',
    label: 'Flash Flood Intelligence',
    implementedInP04: true,
    description: 'Hilly & agency watersheds: rainfall, soil moisture & slope.',
  },
  {
    id: 'heatwave',
    label: 'Heatwave & Thermal Stress',
    implementedInP04: true,
    description: 'APSDMA 28-district baseline + live Open-Meteo heat index & advisories.',
  },
  {
    id: 'rainfall-ews',
    label: 'Rainfall & Inundation EWS',
    implementedInP04: true,
    description: 'Live RainViewer radar playback + 72h forecast & IMD thresholds.',
  },
  {
    id: 'urban-flood',
    label: 'Urban Flood Nowcasting',
    implementedInP04: true,
    description: 'Street-level drainage analysis, flooded roads & safe emergency routes.',
  },
  {
    id: 'landslide',
    label: 'Landslide Risk Monitor',
    implementedInP04: true,
    description: 'Ghat & slope susceptibility, soil saturation & field observations.',
  },
  {
    id: 'disaster-intelligence',
    label: 'Disaster Intelligence',
    implementedInP04: true,
    description: 'GIS-driven disaster intelligence: seismic hazard, DEM terrain, OSM footprints, and hospital response routing.',
  },
];
