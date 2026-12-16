import { BRAND, titled } from "@/lib/brand";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import GoogleProvider from "@/components/GoogleProvider";
import SmoothScroll from "@/components/SmoothScroll";
import { Analytics } from "@vercel/analytics/next";
import "lenis/dist/lenis.css";

export const metadata = {
  title: `${BRAND.name} — ${BRAND.tagline}`,
  description:
    "A community-driven travel guide to India's most remarkable places — from iconic cities to secret corners.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <GoogleProvider>
          <SmoothScroll />
          <Navbar />
          <main>{children}</main>
          <Footer />
        </GoogleProvider>
        <Analytics />
      </body>
    </html>
  );
}
