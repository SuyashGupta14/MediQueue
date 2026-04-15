import React from 'react';
import { CheckCircle, XCircle } from 'lucide-react';

const rules = [
    { label: 'At least 8 characters',         test: (p) => p.length >= 8 },
    { label: 'At least one uppercase letter',  test: (p) => /[A-Z]/.test(p) },
    { label: 'At least one number',            test: (p) => /[0-9]/.test(p) },
    { label: 'At least one special character', test: (p) => /[!@#$%^&*(),.?":{}|<>]/.test(p) },
];

/**
 * Shows live password rules as user types.
 * Only renders when password is non-empty.
 * @param {string} password - the current password value
 */
export const PasswordStrengthChecker = ({ password }) => {
    if (!password) return null;

    const allPassed = rules.every(rule => rule.test(password));

    return (
        <div className="mt-2 p-3 bg-gray-50 border border-gray-200 rounded-lg">
            <p className="text-xs font-medium text-gray-600 mb-2">Password must contain:</p>
            <ul className="space-y-1">
                {rules.map((rule) => {
                    const passed = rule.test(password);
                    return (
                        <li key={rule.label} className="flex items-center gap-2 text-xs">
                            {passed
                                ? <CheckCircle className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                                : <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                            }
                            <span className={passed ? 'text-green-700' : 'text-red-500'}>
                                {rule.label}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

/**
 * Validates password strength - use before form submission
 * @param {string} password
 * @returns {{ isValid: boolean, errors: string[] }}
 */
export const validatePasswordStrength = (password) => {
    const errors = rules
        .filter(rule => !rule.test(password))
        .map(rule => rule.label);
    return { isValid: errors.length === 0, errors };
};
