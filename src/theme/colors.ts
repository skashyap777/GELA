// src/theme/colors.ts
export const colors = {
  primary: {
    DEFAULT: '#00FFFF', // Cyan
    light: '#66FFFF',
    dark: '#00CCCC',
    hover: '#00E6E6',
  },
  secondary: {
    DEFAULT: '#6B7280', // Gray
    light: '#9CA3AF',
    dark: '#4B5563',
  },
  accent: {
    cyan: {
      400: '#00FFFF',
      500: '#00E6E6',
    },
    magenta: {
      400: '#FF00FF',
      500: '#E600E6',
    },
    orange: {
      400: '#FF9E00',
    },
    purple: {
      900: '#1A0033',
    },
  },
  neutral: {
    50: '#F9FAFB',
    100: '#F3F4F6',
    200: '#E5E7EB',
    300: '#D1D5DB',
    400: '#9CA3AF',
    500: '#6B7280',
    600: '#4B5563',
    700: '#374151',
    800: '#1F2937',
    900: '#111827',
  },
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#3B82F6',
};

export const gradients = {
  primary: `linear-gradient(135deg, ${colors.primary.DEFAULT} 0%, ${colors.accent.magenta[400]} 100%)`,
  secondary: `linear-gradient(135deg, ${colors.secondary.DEFAULT} 0%, #9CA3AF 100%)`,
};