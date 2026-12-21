// src/services/dashboardService.ts
import { DashboardLayout, DashboardWidget, DashboardConfig } from '../types/dashboard';

// Mock data for dashboard layouts
const mockDashboardLayouts: DashboardLayout[] = [
  {
    id: 'layout1',
    name: 'Default Layout',
    widgets: [
      {
        id: 'widget1',
        type: 'profile-summary',
        position: { x: 0, y: 0 },
        size: { width: 3, height: 2 },
        config: {},
        title: 'Profile Summary'
      },
      {
        id: 'widget2',
        type: 'recent-posts',
        position: { x: 3, y: 0 },
        size: { width: 6, height: 4 },
        config: {},
        title: 'Recent Posts'
      },
      {
        id: 'widget3',
        type: 'community-feed',
        position: { x: 9, y: 0 },
        size: { width: 3, height: 4 },
        config: {},
        title: 'Community Feed'
      },
      {
        id: 'widget4',
        type: 'notifications',
        position: { x: 0, y: 2 },
        size: { width: 3, height: 2 },
        config: {},
        title: 'Notifications'
      },
      {
        id: 'widget5',
        type: 'upcoming-events',
        position: { x: 3, y: 4 },
        size: { width: 3, height: 2 },
        config: {},
        title: 'Upcoming Events'
      },
      {
        id: 'widget6',
        type: 'stats-overview',
        position: { x: 6, y: 4 },
        size: { width: 3, height: 2 },
        config: {},
        title: 'Stats Overview'
      }
    ],
    createdAt: new Date('2023-01-15'),
    updatedAt: new Date(),
    isDefault: true
  }
];

const mockDashboardConfig: DashboardConfig = {
  layout: 'grid',
  theme: 'dark',
  compactMode: false,
  showNotifications: true,
  autoRefresh: true,
  refreshInterval: 300 // 5 minutes
};

export const getDashboardLayouts = async (): Promise<DashboardLayout[]> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  return mockDashboardLayouts;
};

export const getDashboardLayoutById = async (id: string): Promise<DashboardLayout> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const layout = mockDashboardLayouts.find(l => l.id === id);
  if (!layout) {
    throw new Error('Dashboard layout not found');
  }
  
  return layout;
};

export const createDashboardLayout = async (layout: Omit<DashboardLayout, 'id' | 'createdAt' | 'updatedAt'>): Promise<DashboardLayout> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 400));
  
  const newLayout: DashboardLayout = {
    ...layout,
    id: `layout_${Date.now()}`,
    createdAt: new Date(),
    updatedAt: new Date()
  };
  
  mockDashboardLayouts.push(newLayout);
  
  return newLayout;
};

export const updateDashboardLayout = async (id: string, updates: Partial<DashboardLayout>): Promise<DashboardLayout> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 400));
  
  const index = mockDashboardLayouts.findIndex(l => l.id === id);
  if (index === -1) {
    throw new Error('Dashboard layout not found');
  }
  
  mockDashboardLayouts[index] = {
    ...mockDashboardLayouts[index],
    ...updates,
    updatedAt: new Date()
  };
  
  return mockDashboardLayouts[index];
};

export const deleteDashboardLayout = async (id: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const index = mockDashboardLayouts.findIndex(l => l.id === id);
  if (index !== -1) {
    mockDashboardLayouts.splice(index, 1);
  }
};

export const getDashboardConfig = async (): Promise<DashboardConfig> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  return mockDashboardConfig;
};

export const updateDashboardConfig = async (config: Partial<DashboardConfig>): Promise<DashboardConfig> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  Object.assign(mockDashboardConfig, config);
  
  return mockDashboardConfig;
};