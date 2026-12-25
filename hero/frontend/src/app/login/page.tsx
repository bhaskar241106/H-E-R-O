'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Capacitor } from '@capacitor/core';
import { Eye, EyeOff, Lock, Server, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getDefaultRouteForRole } from '../../auth/permissions';

function normalizeHostInput(raw: string): string {
  return raw.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '').replace(/:\d+$/, '');
}

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, user, isLoading } = useAuth();

  const [badgeNumber, setBadgeNumber] = useState<string>('');
  const [pin, setPin] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [customIp, setCustomIp] = useState<string>('');
  const [ipNotice, setIpNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setCustomIp(localStorage.getItem('tactical_server_ip') || '');
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const isNativeAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
    if (isNativeAndroid) {
      router.replace('/officer');
    } else {
      router.replace(getDefaultRouteForRole(user.role));
    }
  }, [isAuthenticated, user, router]);

  const handleSaveIp = () => {
    if (typeof window === 'undefined') return;
    const cleanIp = normalizeHostInput(customIp);
    if (cleanIp) {
      localStorage.setItem('tactical_server_ip', cleanIp);
      setCustomIp(cleanIp);
      setIpNotice(`Server IP saved: ${cleanIp}:5001`);
    } else {
      localStorage.removeItem('tactical_server_ip');
      setIpNotice('Server IP cleared (using default host)');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIpNotice(null);

    if (!badgeNumber.trim()) {
      setError('User ID is required (e.g. p1, p2, or admin).');
      return;
    }
    if (!pin) {
      setError('Password is required.');
      return;
    }

    if (typeof window !== 'undefined') {
      const cleanIp = normalizeHostInput(customIp);
      if (cleanIp) {
        localStorage.setItem('tactical_server_ip', cleanIp);
      } else {
        localStorage.removeItem('tactical_server_ip');
      }
    }

    try {
      const loggedInUser = await login(badgeNumber.trim(), pin);
      const isNativeAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
      if (isNativeAndroid) {
        router.push('/officer');
      } else {
        router.push(getDefaultRouteForRole(loggedInUser.role));
      }
    } catch (err: any) {
      setError(err?.message || 'Login failed. Check User ID, password, and Server IP.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col items-center justify-center p-4">
      {/* UX4G Top Government Accent Bar */}
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-[#FF9933] via-[#1557A6] to-[#1AA64A]" />

        <div className="p-6 sm:p-8 space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#0B2348] text-white flex items-center justify-center mx-auto shadow-sm">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#1557A6]">
              Andhra Pradesh Police • UX4G
            </p>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              HERO — Earthquake Operations
            </h1>
            <p className="text-xs text-slate-600">
              Authorized District &amp; Field Responder Access
            </p>
          </div>

          {/* Single Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-3.5 py-2.5 text-xs font-semibold"
              >
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="login-id" className="text-xs font-bold text-slate-700 block">
                Officer / Command ID
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-id"
                  type="text"
                  autoComplete="username"
                  value={badgeNumber}
                  onChange={(e) => setBadgeNumber(e.target.value)}
                  placeholder="p1 / p2 / admin"
                  className="w-full min-h-[44px] bg-white border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1557A6]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-pin" className="text-xs font-bold text-slate-700 block">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-pin"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Enter password"
                  className="w-full min-h-[44px] bg-white border border-slate-300 rounded-xl pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1557A6]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer p-1"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#0B2348] hover:bg-[#1557A6] disabled:opacity-50 text-white text-sm font-bold tracking-wide transition cursor-pointer shadow-sm"
            >
              {isLoading ? 'Signing in...' : 'Secure Login'}
            </button>
          </form>

          {/* Enterable Server IP at bottom */}
          <div className="border-t border-slate-200 pt-4 space-y-2">
            <label htmlFor="server-ip" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-[#1557A6]" />
              Laptop / District Server IP
            </label>
            <div className="flex gap-2">
              <input
                id="server-ip"
                type="text"
                value={customIp}
                onChange={(e) => setCustomIp(e.target.value)}
                placeholder="e.g. 192.168.1.10"
                className="flex-1 min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1557A6]"
              />
              <button
                type="button"
                onClick={handleSaveIp}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer"
              >
                Save IP
              </button>
            </div>
            {ipNotice && <p className="text-xs text-[#1AA64A] font-semibold">{ipNotice}</p>}
          </div>
        </div>
      </div>

      <p className="mt-4 text-[11px] text-slate-500 text-center">
        Offline-First Local LAN &amp; Mesh • WCAG 2.1 AA Compliant (UX4G)
      </p>
    </div>
  );
}
