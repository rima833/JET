import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import { Toaster } from 'sonner';
import { MotionProvider } from '@/components/motion/MotionProvider';
import { ScrollToTopManager } from '@/components/layout/ScrollToTopManager';
import { getSiteSettings } from '@/lib/data';
import { getSiteUrl } from '@/lib/utils';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  weight: ['500', '600', '700', '800'],
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  weight: ['400', '500', '600'],
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#0A1628',
  width: 'device-width',
  initialScale: 1,
};

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const siteUrl = getSiteUrl();

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: settings.seo_defaults.default_title,
      template: `%s | ${settings.company_info.company_name}`,
    },
    description: settings.seo_defaults.default_description,
    keywords: settings.seo_defaults.keywords
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
    openGraph: {
      type: 'website',
      locale: 'en_NG',
      url: siteUrl,
      siteName: settings.company_info.company_name,
      title: settings.seo_defaults.default_title,
      description: settings.seo_defaults.default_description,
    },
    twitter: {
      card: 'summary_large_image',
      title: settings.seo_defaults.default_title,
      description: settings.seo_defaults.default_description,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-white font-sans text-slate-900 antialiased"
      >
        <MotionProvider>
          <ScrollToTopManager />
          {children}
          <Toaster
            position="top-right"
            richColors
            closeButton
            toastOptions={{
              className: 'font-sans',
            }}
          />
        </MotionProvider>
      </body>
    </html>
  );
}
