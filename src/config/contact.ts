export const contact = {
  whatsappDisplay: '+91 98990 54206',
  whatsappHref: 'https://wa.me/919899054206',
  callDisplay: '+91 98990 54206',
  callHref: 'tel:+919899054206',
  quoteMessage: 'Hi SafeDrive! I want a quote for my vehicle.',
};

export function getWhatsAppQuoteUrl(message = contact.quoteMessage) {
  return `${contact.whatsappHref}?text=${encodeURIComponent(message)}`;
}
