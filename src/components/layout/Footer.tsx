import { Mail, PhoneCall } from 'lucide-react';
import { SafeRouteLogo } from '@/src/assets/SafeRouteLogo';
import { FOOTER_LINKS, SITE_CONFIG } from '@/src/config/site';

interface FooterProps {
  onOpenEmergency: () => void;
  onOpenDashboard?: () => void;
  onNavigateHomeSection?: (href: string, label: string) => void;
}

export function Footer({
  onOpenEmergency,
  onOpenDashboard,
  onNavigateHomeSection,
}: FooterProps) {
  return (
    <footer className="bg-navy-950 text-slate-200">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand & Short Description */}
          <div className="md:col-span-5">
            <a
              href="#home"
              onClick={(e) => {
                if (onNavigateHomeSection) {
                  e.preventDefault();
                  onNavigateHomeSection('#home', 'Home');
                }
              }}
              className="inline-flex items-center gap-2.5 whitespace-nowrap rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              <SafeRouteLogo variant="light" className="h-9 w-9 shrink-0" />
              <span className="font-display text-lg font-bold tracking-tight text-white">
                {SITE_CONFIG.brandName}
              </span>
            </a>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-300">
              {SITE_CONFIG.supportingDescription}
            </p>
          </div>

          {/* Footer Links */}
          <div className="md:col-span-3">
            <h2 className="font-display text-sm font-semibold text-white">Quick Links</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {FOOTER_LINKS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={(e) => {
                      if (item.href === '#dashboard' && onOpenDashboard) {
                        e.preventDefault();
                        onOpenDashboard();
                      } else if (item.href !== '#contact' && onNavigateHomeSection) {
                        e.preventDefault();
                        onNavigateHomeSection(item.href, item.label);
                      }
                    }}
                    className="inline-block py-0.5 text-slate-300 transition-colors duration-150 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact & Emergency Support */}
          <div id="contact" className="md:col-span-4 scroll-mt-24">
            <h2 className="font-display text-sm font-semibold text-white">
              Contact &amp; Emergency Info
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              In an urgent situation, always call your local official emergency services directly
              (such as 112 in India, 911, or 999). SafeRoute AI provides quick dialer, GPS
              link sharing, and on-device trusted contact tools below.
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={onOpenEmergency}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
              >
                <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Emergency Support (112)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="mt-10 rounded-xl border border-white/15 bg-white/5 px-5 py-4">
          <p className="text-xs leading-relaxed text-slate-200 sm:text-sm">
            <span className="font-semibold text-white">Disclaimer: </span>
            {SITE_CONFIG.disclaimer}
          </p>
        </div>

        {/* Copyright */}
        <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>{SITE_CONFIG.copyright}</p>
          <p>{SITE_CONFIG.projectTitle}</p>
        </div>
      </div>
    </footer>
  );
}
