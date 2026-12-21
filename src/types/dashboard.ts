// src/types/dashboard.ts
export interface DashboardLayout {
  id: string;
  name: string;
  widgets: DashboardWidget[];
  createdAt: Date;
  updatedAt: Date;
  isDefault: boolean;
}

export interface DashboardWidget {
  id: string;
  type: WidgetType;
  position: { x: number; y: number };
  size: { width: number; height: number };
  config: Record<string, any>; // Widget-specific configuration
  title?: string;
}

export type WidgetType = 
  | 'profile-summary'
  | 'recent-posts'
  | 'community-feed'
  | 'notifications'
  | 'upcoming-events'
  | 'stats-overview'
  | 'quick-actions'
  | 'weather'
  | 'news-feed';

export interface DashboardConfig {
  layout: 'grid' | 'sidebar' | 'single-column';
  theme: 'light' | 'dark' | 'auto';
  compactMode: boolean;
  showNotifications: boolean;
  autoRefresh: boolean;
  refreshInterval: number; // in seconds
}