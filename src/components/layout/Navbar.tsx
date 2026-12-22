import type { MouseEvent } from 'react';
import { Menu, PhoneCall, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SafeRouteLogo } from '@/src/assets/SafeRouteLogo';
import { NAV_ITEMS, SITE_CONFIG } from '@/src/config/site';

interface NavbarProps {
  activeView?: 'home' | 'dashboard';
  onOpenDashboard?: () => void;
  onNavigateHomeSection?: (href: string, label: string) => void;
  onOpenEmergency: () => void;
  onSectionPending?: (label: string) => void;
}

export function Navbar({
  activeView = 'home',
  onOpenDashboard,
  onNavigateHomeSection,
  onOpenEmergency,
  onSectionPending,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleNavClick = (event: MouseEvent<HTMLAnchorElement>, href: string, label: string) => {
    setMobileMenuOpen(false);
    if (href === '#dashboard' && onOpenDashboard) {
      event.preventDefault();
      onOpenDashboard();
      return;
    }

    if (href.startsWith('#')) {
      if (onNavigateHomeSection) {
        event.preventDefault();
        onNavigateHomeSection(href, label);
        return;
      }
      const target = document.getElementById(href.slice(1));
      if (!target && onSectionPending) {
        event.preventDefault();
        onSectionPending(label);
      }
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-6 sm:px-6 lg:gap-8 lg:px-8">
        {/* Zone 1: Logo + Website Name */}
        <a
          href="#home"
          onClick={(e) => handleNavClick(e, '#home', 'Home')}
          className="inline-flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
        >
          <SafeRouteLogo className="h-8 w-8 sm:h-9 sm:w-9 shrink-0" />
          <span className="font-display text-base sm:text-lg font-bold tracking-tight text-navy-900">
            {SITE_CONFIG.brandName}
          </span>
        </a>

        {/* Zone 2: Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isDashboardActive = activeView === 'dashboard' && item.href === '#dashboard';
            return (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.href, item.label)}
                aria-current={isDashboardActive ? 'page' : undefined}
                className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-blue-700 after:transition-transform after:duration-150 ${
                  isDashboardActive
                    ? 'text-navy-950 font-semibold after:scale-x-100'
                    : 'text-slate-600 hover:text-navy-900 after:scale-x-0 hover:after:scale-x-100'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Emergency SOS Primary Action + Mobile Menu Toggle */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenEmergency();
            }}
            aria-label={SITE_CONFIG.emergencyLabel}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 sm:gap-2 rounded-xl bg-rose-600 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-colors duration-150 hover:bg-rose-700 active:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 cursor-pointer"
          >
            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Emergency<span className="hidden sm:inline"> Support</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 md:hidden cursor-pointer"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile navigation"
          className="border-t border-slate-200 bg-white px-4 py-4 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isDashboardActive = activeView === 'dashboard' && item.href === '#dashboard';
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href, item.label)}
                  aria-current={isDashboardActive ? 'page' : undefined}
                  className={`flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-base font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                    isDashboardActive
                      ? 'bg-[#F4F8FF] text-navy-950 font-semibold'
                      : 'text-slate-700 hover:bg-blue-50/70 hover:text-navy-900'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
