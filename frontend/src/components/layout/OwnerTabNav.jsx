/**
 * OwnerTabNav — Shared tab navigation for all Clinic Owner pages
 * 
 * WHY a shared component?
 * Instead of duplicating navigation links on every owner page,
 * we create one component and reuse it. If we add a new page later,
 * we only update this one file.
 * 
 * HOW it works:
 * - useLocation() gives us the current URL path
 * - We compare it against each tab's route to highlight the active tab
 * - Link components handle navigation without full page reloads (SPA)
 */

import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, BarChart3, FileText, CreditCard, Settings } from 'lucide-react';
import { ROUTES } from '../../utils/constants';

const tabs = [
    { label: 'Dashboard', path: ROUTES.CLINIC_OWNER_DASHBOARD, icon: LayoutDashboard },
    { label: 'Analytics', path: ROUTES.CLINIC_OWNER_ANALYTICS, icon: BarChart3 },
    { label: 'Token Records', path: ROUTES.CLINIC_OWNER_RECORDS, icon: FileText },
    { label: 'Transactions', path: ROUTES.CLINIC_OWNER_TRANSACTIONS, icon: CreditCard },
    { label: 'Settings', path: ROUTES.CLINIC_OWNER_SETTINGS, icon: Settings },
];

export const OwnerTabNav = () => {
    // useLocation returns { pathname: '/clinic-owner/dashboard', ... }
    const { pathname } = useLocation();

    return (
        <div className="border-b border-gray-200 mb-8">
            <nav className="flex gap-1 -mb-px overflow-x-auto">
                {tabs.map((tab) => {
                    // Check if current URL matches this tab's path
                    const isActive = pathname === tab.path;

                    return (
                        <Link
                            key={tab.path}
                            to={tab.path}
                            className={`
                                flex items-center gap-2 px-4 py-3 text-sm font-medium 
                                border-b-2 whitespace-nowrap transition-colors
                                ${isActive
                                    ? 'border-teal-500 text-teal-600'           // Active: teal underline + text
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'  // Inactive: no underline, gray
                                }
                            `}
                        >
                            <tab.icon className="w-4 h-4" />
                            {tab.label}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
};
