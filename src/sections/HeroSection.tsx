import { ChevronRight } from 'lucide-react';
import { getWhatsAppQuoteUrl } from '../config/contact';

// Each choice has its own message, so GA4's outbound clicks show which was tapped.
const choices = [
  {
    title: 'Naya quote ya renewal',
    detail: 'Bike ya car',
    message: 'Hi SafeDrive! Mujhe gaadi ka insurance quote chahiye (naya ya renewal).',
  },
  {
    title: 'Policy expire ho gayi',
    detail: 'Aage kya karna hai',
    message: 'Hi SafeDrive! Meri policy expire ho gayi hai. Aage kya karna hai?',
  },
  {
    title: 'Accident ya claim',
    detail: 'Documents aur garage mein madad',
    message: 'Hi SafeDrive! Mujhe accident/claim mein madad chahiye.',
  },
  {
    title: 'Abhi renew kar liya?',
    detail: 'Expiry date bhejiye, agle saal yaad dilayenge',
    message: 'Hi SafeDrive! Maine abhi renew kar liya hai. Agle saal yaad dilaiye. Meri expiry date: ',
    later: true,
  },
];

export default function HeroSection() {
  return (
    <section
      id="home"
      className="bg-white pt-[72px]"
      style={{
        background:
          'radial-gradient(circle at 18% 30%, rgba(20, 184, 166, 0.08) 0%, transparent 45%), radial-gradient(circle at 82% 45%, rgba(20, 184, 166, 0.08) 0%, transparent 45%)',
      }}
    >
      <div className="max-w-[1100px] mx-auto w-full px-4 md:px-6 pt-5 pb-10 lg:py-20 grid gap-y-4 md:max-w-[640px] lg:max-w-[1100px] lg:grid-cols-2 lg:gap-x-16 lg:gap-y-6">
        <div className="lg:col-start-1 lg:row-start-1 lg:self-end">
          <h1 className="font-montserrat font-bold text-[27px] sm:text-[34px] lg:text-[44px] leading-[1.2] tracking-tight text-teal-dark">
            Aaj aapko kya chahiye?
          </h1>
          <p className="font-opensans text-sm lg:text-lg text-slate-600 mt-2 leading-relaxed">
            Ek button dabaiye, WhatsApp message pehle se likha milega.
          </p>
        </div>

        <ul className="space-y-2.5 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:self-center">
          {choices.map((choice) => (
            <li key={choice.title}>
              <a
                href={getWhatsAppQuoteUrl(choice.message)}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center justify-between gap-3 rounded-2xl border-2 bg-white px-4 py-3 lg:py-4 hover:bg-mint transition-colors ${
                  choice.later ? 'border-dashed border-slate-400' : 'border-teal-dark'
                }`}
              >
                <span>
                  <span className="block font-montserrat font-bold text-[17px] text-teal-dark">{choice.title}</span>
                  <span className="block font-opensans text-[13px] text-slate-600">{choice.detail}</span>
                </span>
                <ChevronRight className="w-5 h-5 shrink-0 text-teal-dark" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>

        <div className="lg:col-start-1 lg:row-start-2 lg:self-start">
          <div className="flex items-center gap-3 bg-mint rounded-2xl p-3">
            <span aria-hidden="true" className="flex-none w-11 h-11 rounded-full bg-teal-dark text-white font-montserrat font-bold grid place-items-center">
              R
            </span>
            <p className="font-opensans text-[13px] text-slate-700 leading-snug">
              <strong className="block">Rahul Prajapati</strong>
              SafeDrive Insurance, Meerut. POSP with Policybazaar
            </p>
          </div>
          <p className="font-opensans text-[11px] text-slate-500 mt-2.5">Insurance is the subject matter of solicitation.</p>
        </div>
      </div>
    </section>
  );
}
