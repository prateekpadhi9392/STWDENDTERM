import { useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowUpRight,
  BarChart3,
  Instagram,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  PlusCircle,
  Settings,
  Wallet,
} from 'lucide-react';
import { OFFICIAL_INSTAGRAM, getInstagramProfileUrl } from '../lib/social';
import { BrandMonogram } from './BrandMonogram';

interface SidebarProps {
  user: User;
  activeNav: string;
  instagramHandle?: string;
  onNavigate: (section: string) => void;
  onOpenBudget: () => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  user,
  activeNav,
  instagramHandle,
  onNavigate,
  onOpenBudget,
  onOpenSettings,
  onSignOut,
}: SidebarProps) {
  const [imgError, setImgError] = useState(false);

  const initials = (user.displayName || user.email || 'BC')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navItems = [
    {
      id: 'overview',
      label: 'Overview',
      icon: LayoutDashboard,
      action: () => onNavigate('overview'),
    },
    {
      id: 'history',
      label: 'Transactions',
      icon: ListOrdered,
      action: () => onNavigate('history'),
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: BarChart3,
      action: () => onNavigate('analytics'),
    },
    {
      id: 'budget',
      label: 'Monthly Budget',
      icon: Wallet,
      action: onOpenBudget,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      action: onOpenSettings,
    },
  ];

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#FFFFFF] border-r border-[#E6E1D8] min-h-screen sticky top-0 h-screen justify-between p-5">
        <div>
          <a
            href="#overview"
            onClick={() => onNavigate('overview')}
            className="flex items-center gap-3 px-2 py-2 mb-7"
          >
            <BrandMonogram size="md" />
            <div className="min-w-0">
              <span className="font-display text-base font-bold tracking-tight text-[#29262A] whitespace-nowrap block leading-tight">
                BENNETT CAMPUS
              </span>
              <span className="text-[11px] font-semibold text-[#641D32] whitespace-nowrap block mt-0.5">
                STUDENT FINANCE
              </span>
            </div>
          </a>

          <nav aria-label="Primary sidebar navigation" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-xl transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#641D32] text-[#FAF8F4] shadow-xs'
                      : 'text-[#5C565E] hover:text-[#641D32] hover:bg-[#FAF8F4]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Campus Instagram, Student Profile, Settings & Logout */}
        <div className="space-y-3">
          <a
            href={
              instagramHandle
                ? getInstagramProfileUrl(instagramHandle)
                : OFFICIAL_INSTAGRAM.url
            }
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] hover:bg-[#F5EFE6] border border-[#E6E1D8] hover:border-[#C6A66B] transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[#641D32]/10 text-[#641D32] flex items-center justify-center shrink-0">
                <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-[#29262A] block leading-tight">
                  Instagram
                </span>
                <span className="text-[11px] text-[#641D32] truncate block">
                  {instagramHandle
                    ? `@${instagramHandle}`
                    : OFFICIAL_INSTAGRAM.displayHandle}
                </span>
              </div>
            </div>
            <ArrowUpRight
              className="w-3.5 h-3.5 text-[#6B646D] group-hover:text-[#641D32] transition-colors shrink-0"
              aria-hidden="true"
            />
          </a>

          <div className="pt-3 border-t border-[#E6E1D8]">
          <div className="flex items-center gap-3 px-2 py-2 mb-3">
            {user.photoURL && !imgError ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Student profile'}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-9 h-9 rounded-full object-cover border border-[#C6A66B]/70 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#641D32]/10 text-[#641D32] font-semibold text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#29262A] truncate">
                {user.displayName || 'Bennett Student'}
              </p>
              <p className="text-xs text-[#6B646D] truncate">{user.email}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#29262A] bg-[#FAF8F4] hover:bg-[#F0EFED] border border-[#E6E1D8] rounded-xl transition-colors whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Account</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#641D32] bg-[#641D32]/8 hover:bg-[#641D32]/15 border border-[#641D32]/20 rounded-xl transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#E6E1D8] px-4 py-2.5 flex items-center justify-between gap-3">
        <a
          href="#overview"
          onClick={() => onNavigate('overview')}
          className="flex items-center gap-2.5 min-w-0"
        >
          <BrandMonogram size="sm" />
          <span className="font-display text-sm font-bold tracking-tight text-[#29262A] whitespace-nowrap truncate">
            BENNETT CAMPUS
          </span>
        </a>

        <div className="flex items-center gap-1.5 shrink-0">
          <a
            href={
              instagramHandle
                ? getInstagramProfileUrl(instagramHandle)
                : OFFICIAL_INSTAGRAM.url
            }
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open Instagram"
            className="p-1.5 text-[#641D32] hover:bg-[#FAF8F4] rounded-lg transition-colors"
          >
            <Instagram className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Account settings"
            className="p-1.5 text-[#5C565E] hover:text-[#641D32] rounded-lg"
          >
            <Settings className="w-4 h-4" />
          </button>
          {user.photoURL && !imgError ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Student profile'}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-8 h-8 rounded-full object-cover border border-[#C6A66B]/70"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#641D32]/10 text-[#641D32] font-semibold text-xs flex items-center justify-center">
              {initials}
            </div>
          )}
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#E6E1D8] px-2 py-1.5 grid grid-cols-5 gap-1"
      >
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium ${
            activeNav === 'overview' ? 'text-[#641D32]' : 'text-[#6B646D]'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 mb-0.5" />
          <span>Overview</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('add-expense')}
          className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium ${
            activeNav === 'add-expense' ? 'text-[#641D32]' : 'text-[#6B646D]'
          }`}
        >
          <PlusCircle className="w-4 h-4 mb-0.5" />
          <span>Add</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('history')}
          className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium ${
            activeNav === 'history' ? 'text-[#641D32]' : 'text-[#6B646D]'
          }`}
        >
          <ListOrdered className="w-4 h-4 mb-0.5" />
          <span>History</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium ${
            activeNav === 'analytics' ? 'text-[#641D32]' : 'text-[#6B646D]'
          }`}
        >
          <BarChart3 className="w-4 h-4 mb-0.5" />
          <span>Analytics</span>
        </button>
        <button
          type="button"
          onClick={onOpenBudget}
          className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium ${
            activeNav === 'budget' ? 'text-[#641D32]' : 'text-[#6B646D]'
          }`}
        >
          <Wallet className="w-4 h-4 mb-0.5" />
          <span>Budget</span>
        </button>
      </nav>
    </>
  );
}
