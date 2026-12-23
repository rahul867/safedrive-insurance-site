import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Navigation from './sections/Navigation';
import HeroSection from './sections/HeroSection';
import ProductsSection from './sections/ProductsSection';
import ClaimAssistanceSection from './sections/ClaimAssistanceSection';
import BlogPreviewSection from './sections/BlogPreviewSection';
import Footer from './sections/Footer';
import ActionBar from './components/ActionBar';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  useEffect(() => {
    // Refresh ScrollTrigger on load to ensure correct positions
    ScrollTrigger.refresh();

    return () => {
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, []);

  return (
    <div className="relative">
      <Navigation />
      <main>
        <HeroSection />
        <ProductsSection />
        <ClaimAssistanceSection />
        <BlogPreviewSection />
      </main>
      <Footer />
      <ActionBar />
    </div>
  );
}
