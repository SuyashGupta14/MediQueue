import React from 'react';

export const Card = ({ 
  children, 
  className = '', 
  padding = 'default',
  shadow = true,
  ...props 
}) => {
  const paddingClasses = {
    none: '',
    sm: 'p-3',
    default: 'p-6',
    lg: 'p-8'
  };
  
  const shadowClass = shadow ? 'shadow-md' : '';
  
  return (
    <div
      className={`bg-white rounded-lg border border-gray-200 ${paddingClasses[padding]} ${shadowClass} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

