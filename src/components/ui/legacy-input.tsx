import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  icon?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({ 
  label, 
  icon, 
  error,
  className = '',
  ...props 
}) => {
  return (
    <div className="flex flex-col gap-2 w-full">
      {label && (
        <label className="text-xs font-bold uppercase tracking-widest text-on-surface-variant ml-1">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline text-xl">
            {icon}
          </span>
        )}
        <input
          className={`
            w-full py-4 bg-surface-container-low border-none rounded-lg text-on-surface 
            placeholder:text-outline focus:ring-1 focus:ring-primary/20 
            transition-all outline-none
            ${icon ? 'pl-12' : 'pl-4'}
            ${error ? 'ring-1 ring-error/50' : ''}
            ${className}
          `}
          {...props}
        />
      </div>
      {error && <p className="text-xs text-error font-medium ml-1">{error}</p>}
    </div>
  );
};
