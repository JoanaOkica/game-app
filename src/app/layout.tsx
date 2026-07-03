import type { Metadata } from "next";
import { Baloo_2, Nunito } from "next/font/google";
import { Toaster } from "sonner";
import { Providers } from "@/components/providers";
import "./globals.css";

const display = Baloo_2({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const body = Nunito({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Petal Meadow — adopt a little friend",
    template: "%s · Petal Meadow",
  },
  description:
    "A cozy virtual pet world. Adopt a pet, keep it fed and happy, play minigames and earn coins — a small game made with love.",
  openGraph: {
    title: "Petal Meadow — adopt a little friend",
    description:
      "A cozy virtual pet world. Adopt a pet, keep it fed and happy, play minigames and earn coins.",
    type: "website",
    url: siteUrl,
    images: [{ url: "/assets/og-image.png", width: 1200, height: 630, alt: "Petal Meadow" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Petal Meadow — adopt a little friend",
    description: "A cozy virtual pet world made by one person with a lot of love.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable} antialiased`}>
        <Providers>
          {children}
          <Toaster position="top-center" richColors closeButton />
        </Providers>
      </body>
    </html>
  );
}
