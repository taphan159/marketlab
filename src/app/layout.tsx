import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import 'katex/dist/katex.min.css';
import './globals.css';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { TooltipProvider } from '@/components/ui/tooltip';
import { LearningModeProvider } from '@/contexts/LearningModeContext';
import { ThemeProvider } from '@/contexts/ThemeContext';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'MarketLab — Quantitative Finance & Market Education Platform',
    template: '%s | MarketLab',
  },
  description:
    'Interactive financial education platform for high school and university students featuring live market charts, CAPM risk labs, DCF valuation, macro yield curves, and in-browser Python data science.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-background font-sans text-foreground antialiased overflow-x-clip">
        <ThemeProvider>
          <LearningModeProvider>
            <TooltipProvider delayDuration={150}>
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-md"
              >
                Skip to main content
              </a>
              <div className="flex min-h-screen flex-col">
                <Header />
                <main id="main-content" className="flex-1">
                  {children}
                </main>
                <Footer />
              </div>
            </TooltipProvider>
          </LearningModeProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
