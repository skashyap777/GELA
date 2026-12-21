/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#00FFFF",
          light: "#66FFFF",
          dark: "#00CCCC",
          hover: "#00E6E6",
        },
        secondary: {
          DEFAULT: "#6B7280",
          light: "#9CA3AF",
          dark: "#4B5563",
        },
        accent: {
          cyan: {
            400: "#00FFFF",
            500: "#00E6E6",
          },
          magenta: {
            400: "#FF00FF",
            500: "#E600E6",
          },
          orange: {
            400: "#FF9E00",
          },
          purple: {
            900: "#1A0033",
          }
        },
        neutral: {
          50: "#F9FAFB",
          100: "#F3F4F6",
          200: "#E5E7EB",
          300: "#D1D5DB",
          400: "#9CA3AF",
          500: "#6B7280",
          600: "#4B5563",
          700: "#374151",
          800: "#1F2937",
          900: "#111827",
        },
        success: "#10B981",
        warning: "#F59E0B",
        error: "#EF4444",
        info: "#3B82F6",
      },
      fontFamily: {
        orbitron: ['Orbitron', 'monospace'],
        rajdhani: ['Rajdhani', 'sans-serif'],
        sans: ['Rajdhani', 'sans-serif'],
      },
      spacing: {
        xs: "0.5rem",
        sm: "0.75rem", 
        md: "1rem",
        lg: "1.5rem",
        xl: "2rem",
        '2xl': "3rem",
        '3xl': "4rem",
        section: "2rem",
        container: "1rem",
      },
      borderRadius: {
        sm: "0.25rem",
        md: "0.375rem",
        lg: "0.5rem",
        xl: "0.75rem",
        '2xl': "1rem",
        '3xl': "1.5rem",
        container: "0.75rem",
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      }
    },
  },
  plugins: [],
}
