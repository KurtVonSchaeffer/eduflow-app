import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  glass?: boolean;
}

export const Card: React.FC<CardProps> = ({ 
  children, 
  className = '', 
  glass = false 
}) => {
  return (
    <div className={`
      rounded-xl overflow-hidden
      ${glass 
        ? 'bg-surface-container-lowest/80 backdrop-blur-2xl border border-white/40 shadow-[0_24px_64px_rgba(19,27,46,0.06)]' 
        : 'bg-surface-container-lowest shadow-[0_8px_24px_rgba(0,0,0,0.04)] border border-outline-variant/5'}
      ${className}
    `}>
      {children}
    </div>
  );
};
