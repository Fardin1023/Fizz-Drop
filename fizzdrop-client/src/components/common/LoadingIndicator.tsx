import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

interface LoadingIndicatorProps {
  loading: boolean;
  label?: string;
  className?: string;
  iconClassName?: string;
}

/**
 * Displays a spinning loading indicator only while data is loading,
 * smoothly fading out and unmounting once loading completes.
 */
export const LoadingIndicator: React.FC<LoadingIndicatorProps> = ({
  loading,
  label,
  className = '',
  iconClassName = 'w-4 h-4',
}) => {
  const [visible, setVisible] = useState(loading);

  useEffect(() => {
    if (loading) {
      setVisible(true);
    } else {
      const timer = setTimeout(() => setVisible(false), 350);
      return () => clearTimeout(timer);
    }
  }, [loading]);

  if (!visible && !loading) return null;

  return (
    <span
      className={`inline-flex items-center gap-1.5 transition-all duration-300 pointer-events-none select-none ${
        loading ? 'opacity-100 scale-100' : 'opacity-0 scale-90'
      } ${className}`}
      aria-live="polite"
    >
      <RefreshCw className={`${iconClassName} animate-spin`} />
      {label && <span>{label}</span>}
    </span>
  );
};
