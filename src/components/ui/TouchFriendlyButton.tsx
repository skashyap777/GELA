// src/components/ui/TouchFriendlyButton.tsx
import React, { forwardRef } from 'react';
import AnimatedButton from './AnimatedButton';

interface TouchFriendlyButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
  // Accessibility props
  ariaLabel?: string;
  description?: string;
}

const TouchFriendlyButton = forwardRef<HTMLButtonElement, TouchFriendlyButtonProps>(({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  icon,
  children,
  ariaLabel,
  description,
  ...props
}, ref) => {
  // Increase touch target size for better mobile experience
  const sizeClasses = {
    sm: "h-12 min-h-12 px-4 text-sm", // Increased from h-9 to h-12
    md: "h-14 min-h-14 px-6 py-2",   // Increased from h-10 to h-14
    lg: "h-16 min-h-16 px-8 text-lg"  // Increased from h-12 to h-16
  };

  return (
    <AnimatedButton
      ref={ref}
      variant={variant}
      size={size}
      isLoading={isLoading}
      icon={icon}
      className={`${sizeClasses[size]} ${props.className || ''}`}
      aria-label={ariaLabel}
      aria-describedby={description ? `${ariaLabel}-description` : undefined}
      {...props}
    >
      {children}
      {description && (
        <span id={`${ariaLabel}-description`} className="sr-only">
          {description}
        </span>
      )}
    </AnimatedButton>
  );
});

TouchFriendlyButton.displayName = 'TouchFriendlyButton';

export default TouchFriendlyButton;