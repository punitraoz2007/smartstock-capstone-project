import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiError } from '../api/client.ts';

export function AuthPage() {
  const { initialized, businessName, login, setupWorkspace, registerCustomer } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Setup / Register shared fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [storeName, setStoreName] = useState('SmartStock Retail Enterprise');
  const [seedDemoData, setSeedDemoData] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (initialized === false) {
        if (name.trim().length < 2) {
          throw new Error('Administrator name must be at least 2 characters.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        await setupWorkspace({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim(),
          businessName: storeName.trim() || 'SmartStock Retail Enterprise',
          seedDemoData,
        });
        showToast('Workspace initialized and signed in as Administrator.', 'success');
      } else if (mode === 'register') {
        if (name.trim().length < 2) {
          throw new Error('Full name must be at least 2 characters.');
        }
        if (phone.trim().length < 6) {
          throw new Error('Please provide a valid phone number.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        await registerCustomer({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim(),
          address: address.trim(),
        });
        showToast('Customer account created successfully.', 'success');
      } else {
        await login(email.trim(), password);
        showToast('Signed in successfully.', 'success');
      }
    } catch (err) {
      const msg =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Authentication failed.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 text-center">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            SmartStock
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {initialized === false
              ? 'First-Run Administrator & Store Setup'
              : `${businessName} · Inventory & Billing Portal`}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          {initialized !== false && (
            <div className="mb-6 grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`rounded py-2 text-xs font-medium transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`rounded py-2 text-xs font-medium transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Customer Sign Up
              </button>
            </div>
          )}

          {initialized === false && (
            <div className="mb-5 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 leading-relaxed">
              Create your primary Administrator account to initialize the database. Staff,
              Manager, and additional accounts can be created from User Management after sign in.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {(initialized === false || mode === 'register') && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            )}

            {initialized === false && (
              <div>
                <label
                  htmlFor="auth-store"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Business / Store Name
                </label>
                <input
                  id="auth-store"
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="SmartStock Retail Enterprise"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            {(initialized === false || mode === 'register') && (
              <div>
                <label
                  htmlFor="auth-phone"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Phone Number
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  required={mode === 'register'}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            )}

            {initialized !== false && mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-address"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Billing Address
                </label>
                <input
                  id="auth-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, City, PIN"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={initialized === false || mode === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password (min 6 characters)"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            {initialized === false && (
              <label className="flex items-start gap-2.5 pt-1 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seedDemoData}
                  onChange={(e) => setSeedDemoData(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>
                  Load sample products, categories, suppliers, customers, and GST sales
                  history for demonstration
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors disabled:opacity-50"
            >
              {submitting
                ? 'Please wait...'
                : initialized === false
                  ? 'Initialize Workspace'
                  : mode === 'register'
                    ? 'Create Customer Account'
                    : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
