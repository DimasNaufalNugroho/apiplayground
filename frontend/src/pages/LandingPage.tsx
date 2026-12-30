import { useTheme } from '@/hooks/useTheme';
import { Footer, Navbar } from '@/components/layout/PublicLayout';
import { Features, Hero, HowItWorks, Methods } from '@/components/landing/Sections';

export default function LandingPage() {
  useTheme();
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <Features />
        <HowItWorks />
        <Methods />
      </main>
      <Footer />
    </div>
  );
}
