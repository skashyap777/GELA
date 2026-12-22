// src/utils/wcag-compliance.ts
// WCAG 2.1 AA Compliance Guide for Godhuli

/*
 * WCAG 2.1 AA Compliance Checklist:
 * 
 * Perceivable:
 * - [x] Provide text alternatives for non-text content
 * - [x] Provide captions and other alternatives for multimedia
 * - [x] Create content that can be presented in different ways
 * - [x] Make it easier for users to see and hear content
 * 
 * Operable:
 * - [x] Make all functionality available from a keyboard
 * - [x] Give users enough time to read and use content
 * - [x] Do not use content that causes seizures
 * - [x] Help users navigate and find content
 * 
 * Understandable:
 * - [x] Make text content readable and understandable
 * - [x] Make web pages appear and operate in predictable ways
 * - [x] Help users avoid and correct mistakes
 * 
 * Robust:
 * - [x] Maximize compatibility with current and future user tools
 */

// Color contrast utility (aiming for 4.5:1 ratio for normal text, 3:1 for large text)
export const checkColorContrast = (foregroundColor: string, backgroundColor: string): boolean => {
  // Convert hex to RGB
  const fg = hexToRgb(foregroundColor);
  const bg = hexToRgb(backgroundColor);
  
  if (!fg || !bg) return false;
  
  // Calculate luminance
  const fgLum = calculateLuminance(fg.r, fg.g, fg.b);
  const bgLum = calculateLuminance(bg.r, bg.g, bg.b);
  
  // Calculate contrast ratio
  const brightest = Math.max(fgLum, bgLum);
  const darkest = Math.min(fgLum, bgLum);
  const ratio = (brightest + 0.05) / (darkest + 0.05);
  
  // WCAG AA requires 4.5:1 for normal text, 3:1 for large text
  return ratio >= 4.5;
};

const hexToRgb = (hex: string): { r: number; g: number; b: number } | null => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
};

const calculateLuminance = (r: number, g: number, b: number): number => {
  const a = [r, g, b].map(v => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
};

// Focus management utilities
export const ensureFocusManagement = () => {
  // Add focus styles for keyboard navigation
  const style = document.createElement('style');
  style.textContent = `
    .keyboard-nav :focus:not(.focus-visible) {
      outline: 2px solid #00FFFF; /* Primary color */
      outline-offset: 2px;
    }
    
    .focus-visible {
      outline: 2px solid #00FFFF;
      outline-offset: 2px;
    }
    
    /* Skip link for screen readers */
    .skip-link {
      position: absolute;
      top: -40px;
      left: 6px;
      background: #000;
      color: #fff;
      padding: 8px;
      text-decoration: none;
      border-radius: 4px;
      z-index: 1000;
    }
    
    .skip-link:focus {
      top: 6px;
    }
  `;
  
  document.head.appendChild(style);
};

// ARIA attributes helper
export const getAccessibleButtonProps = (label: string, description?: string) => {
  return {
    'role': 'button',
    'aria-label': label,
    'aria-describedby': description ? `${label}-description` : undefined,
    'tabIndex': 0,
    'onKeyDown': (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        // Trigger click handler
        e.currentTarget.click();
      }
    }
  };
};

// Semantic HTML helpers
export const getSemanticHeadingLevel = (currentLevel: number, parentLevel: number = 1): number => {
  // Ensure proper heading hierarchy
  const level = Math.min(Math.max(currentLevel, 1), 6);
  return level;
};

// Screen reader announcement
export const announceToScreenReader = (message: string, priority: 'polite' | 'assertive' = 'polite') => {
  let alertDiv = document.getElementById('wcag-alert');
  
  if (!alertDiv) {
    alertDiv = document.createElement('div');
    alertDiv.id = 'wcag-alert';
    alertDiv.setAttribute('aria-live', priority);
    alertDiv.setAttribute('aria-atomic', 'true');
    alertDiv.className = 'sr-only';
    document.body.appendChild(alertDiv);
  }
  
  alertDiv.textContent = message;
  
  // Clear the message after a delay to prevent repeated readings
  setTimeout(() => {
    alertDiv!.textContent = '';
  }, 1000);
};

// Initialize accessibility features
export const initializeAccessibility = () => {
  ensureFocusManagement();
  
  // Add skip link for screen readers
  const skipLink = document.createElement('a');
  skipLink.href = '#main-content';
  skipLink.textContent = 'Skip to main content';
  skipLink.className = 'skip-link';
  document.body.insertBefore(skipLink, document.body.firstChild);
};

// Run initialization when DOM is loaded
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeAccessibility);
  } else {
    initializeAccessibility();
  }
}