import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Shield, Car, Bike } from 'lucide-react';
import SectionHeading from '../components/SectionHeading';
import { getWhatsAppQuoteUrl } from '../config/contact';

gsap.registerPlugin(ScrollTrigger);

const products = [
  {
    icon: Shield,
    title: 'Third Party',
    subtitle: '(TP)',
    price: 'Kam premium',
    bestFor: 'Purani gaadi ya sirf legal requirement poori karni ho',
    description: 'Legal requirement - doosri gaadi ya insaan ko hua nuksaan cover karta hai.',
  },
  {
    icon: Car,
    title: 'Comprehensive',
    subtitle: '',
    price: 'Own damage + third party',
    bestFor: '3-8 saal purani gaadi, daily use',
    description: 'Aapki gaadi + third party dono covered. Theft, accident aur natural disaster bhi, policy ki sharton ke saath.',
  },
  {
    icon: Bike,
    title: 'Zero Dep',
    subtitle: '',
    price: 'Parts par depreciation nahi katta',
    bestFor: 'Nayi gaadi (0-5 saal) ya premium model',
    description: 'Comprehensive ke saath add-on. Deductible aur exclusions lagu rehte hain, gaadi ki age limit insurer ke hisaab se.',
  },
];

export default function ProductsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const cardsRef = useRef<HTMLDivElement[]>([]);

  useEffect(() => {
    if (!sectionRef.current) return;

    const heading = sectionRef.current.querySelector('.section-heading');
    if (heading) {
      gsap.from(heading, {
        opacity: 0,
        y: 20,
        duration: 0.6,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 80%',
          toggleActions: 'play none none none',
        },
      });
    }

    cardsRef.current.forEach((card, i) => {
      if (!card) return;
      gsap.from(card, {
        opacity: 0,
        y: 30,
        duration: 0.7,
        delay: i * 0.15,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 80%',
          toggleActions: 'play none none none',
        },
      });
    });

    return () => {
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, []);

  return (
    <section id="products" ref={sectionRef} className="py-24 bg-white">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="section-heading">
          <SectionHeading
            label="HUMARE COVERS"
            title="3 Plans - Sabke Liye Kuch"
            body="Bike ho ya Car, TP se lekar Zero Dep tak - choose karo jo aapke budget aur safety needs ko suit kare."
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
          {products.map((product, i) => {
            const Icon = product.icon;
            return (
              <div
                key={product.title}
                ref={(el) => { if (el) cardsRef.current[i] = el; }}
                className="bg-mint rounded-2xl p-8 md:p-10 border border-teal/20 transition-all duration-300 hover:-translate-y-2 hover:shadow-card-hover"
              >
                <div className="w-14 h-14 bg-teal-dark rounded-full flex items-center justify-center mb-6">
                  <Icon className="w-7 h-7 text-white" strokeWidth={1.5} />
                </div>

                <h3 className="font-montserrat font-bold text-[22px] text-teal-dark">
                  {product.title}
                </h3>
                {product.subtitle && (
                  <span className="text-sm text-slate-600 font-montserrat">{product.subtitle}</span>
                )}

                <p className="font-montserrat font-bold text-lg text-teal-dark mt-3">
                  {product.price}
                </p>

                <p className="font-opensans text-[13px] text-slate-600 mt-2">
                  <span className="font-semibold text-slate-700">Kiske liye sahi hai: </span>
                  {product.bestFor}
                </p>

                <p className="font-opensans text-[15px] text-slate-600 leading-relaxed mt-4">
                  {product.description}
                </p>

                <a
                  href={getWhatsAppQuoteUrl(`Hi SafeDrive! I want a quote for ${product.title}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-6 font-montserrat font-semibold text-sm px-6 py-2.5 rounded-full border-2 border-teal-dark text-teal-dark hover:bg-teal-dark hover:text-white transition-all duration-200"
                >
                  Ispe Quote Lein
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
