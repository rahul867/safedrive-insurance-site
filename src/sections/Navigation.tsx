import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import gsap from 'gsap';
import { isPrerendered } from '../mount';
import { getWhatsAppQuoteUrl } from '../config/contact';

const navLinks = [
  { label: 'Products', href: '#products' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Meerut Hub', href: '/meerut' },
  { label: 'Reviews', href: '#reviews' },
  { label: 'Blog & Rates', href: '/blog' },
  { label: 'Claim Help', href: '#claim-help' },
];

export default function Navigation() {
  const navRef = useRef<HTMLElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (navRef.current && !isPrerendered()) {
      gsap.from(navRef.current, {
        opacity: 0,
        y: -10,
        duration: 0.5,
        ease: 'power2.out',
        delay: 0.2,
      });
    }
  }, []);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    setMobileOpen(false);

    // Links to other pages (e.g. /blog) navigate normally.
    if (!href.startsWith('#')) return;

    e.preventDefault();
    const el = document.querySelector(href);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <nav
      ref={navRef}
      className="fixed top-0 left-0 right-0 z-50 h-[72px] bg-white/80 backdrop-blur-xl border-b border-teal/15"
    >
      <div className="max-w-[1200px] mx-auto h-full flex items-center justify-between px-4 md:px-6">
        {/* Logo */}
        <a href="#home" onClick={(e) => handleNavClick(e, '#home')} className="flex items-center gap-2.5 flex-shrink-0">
          <img
            src="/safedrive-logo.png"
            alt="SafeDrive Insurance Logo"
            className="w-10 h-10 object-contain rounded-lg shadow-sm"
          />
          <div className="flex flex-col">
            <span className="font-montserrat font-bold text-lg text-teal-dark leading-tight">SafeDrive</span>
            <span className="font-opensans text-[11px] text-slate-400 leading-tight">Ride ho jaaye sure!</span>
          </div>
        </a>

        {/* Desktop Nav - Centered */}
        <div className="hidden md:flex items-center justify-center gap-6 lg:gap-7 flex-1 px-4 lg:px-8">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => handleNavClick(e, link.href)}
              className="font-montserrat font-semibold text-sm text-ink hover:text-teal transition-colors duration-200 whitespace-nowrap"
            >
              {link.label}
            </a>
          ))}
        </div>

        {/* CTA Button */}
        <div className="hidden md:block flex-shrink-0">
          <a
            href={getWhatsAppQuoteUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="font-montserrat font-semibold text-sm text-white bg-teal px-6 py-2.5 rounded-full hover:bg-teal-hover hover:scale-[1.02] transition-all duration-200 inline-block"
          >
            Get Quote Today
          </a>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          className="md:hidden p-2 text-ink"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="md:hidden absolute top-[72px] left-0 right-0 bg-white border-b border-teal/15 shadow-lg">
          <div className="flex flex-col p-4 gap-3">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                className="font-montserrat font-semibold text-sm text-ink hover:text-teal py-2 transition-colors"
              >
                {link.label}
              </a>
            ))}
            <a
              href={getWhatsAppQuoteUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="font-montserrat font-semibold text-sm text-white bg-teal px-6 py-3 rounded-full text-center mt-2"
            >
              Get Quote Today
            </a>
          </div>
        </div>
      )}
    </nav>
  );
}
