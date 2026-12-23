import { contact, getWhatsAppQuoteUrl } from '../config/contact';

/**
 * Phone-only Call + WhatsApp bar. The page's <body> needs "has-action-bar",
 * which hides the floating chat button underneath it.
 */
export default function ActionBar() {
  return (
    <>
      <div className="md:hidden h-24 bg-teal-dark" />
      <div className="md:hidden fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 gap-2.5 bg-white border-t border-slate-300 px-3.5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <a href={contact.callHref} className="font-montserrat font-bold text-[15px] text-center text-teal-dark border-2 border-teal-dark rounded-full py-2.5">
          Call
        </a>
        <a
          href={getWhatsAppQuoteUrl('Hi SafeDrive! Mujhe insurance ke bare mein madad chahiye.')}
          target="_blank"
          rel="noopener noreferrer"
          className="col-span-2 font-montserrat font-bold text-[15px] text-center text-white bg-teal-dark rounded-full py-3"
        >
          WhatsApp karein
        </a>
      </div>
    </>
  );
}
