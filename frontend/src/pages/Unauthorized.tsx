import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export const Unauthorized: React.FC = () => {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
      <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 flex items-center justify-center mb-6">
        <ShieldAlert size={32} />
      </div>
      <h2 className="text-3xl font-extrabold tracking-tight">Access Restricted</h2>
      <p className="text-sm text-[var(--color-text-secondary)] mt-2 max-w-md mx-auto">
        Your assigned system role does not have the privileges required to view this section. Please contact your administrator if you believe this is a discrepancy.
      </p>
      
      <Link 
        to="/" 
        className="mt-8 flex items-center gap-2 px-5 py-2.5 bg-[var(--color-brand-primary)] text-white text-sm font-semibold rounded-xl hover:opacity-95 shadow-sm"
      >
        <ArrowLeft size={16} />
        Back to Dashboard
      </Link>
    </div>
  );
};
