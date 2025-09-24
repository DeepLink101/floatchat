import React from 'react';
import { AlertCircle } from 'lucide-react';

interface AlertProps {
  children: React.ReactNode;
  className?: string;
}

interface AlertDescriptionProps {
  children: React.ReactNode;
}

export const Alert: React.FC<AlertProps> = ({ children, className = '' }) => {
  return (
    <div className={`flex items-start space-x-2 p-4 border border-red-200 rounded-md bg-red-50 dark:bg-red-950 dark:border-red-800 ${className}`}>
      <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
      <div className="flex-1">
        {children}
      </div>
    </div>
  );
};

export const AlertDescription: React.FC<AlertDescriptionProps> = ({ children }) => {
  return (
    <div className="text-sm text-red-700 dark:text-red-300">
      {children}
    </div>
  );
};
