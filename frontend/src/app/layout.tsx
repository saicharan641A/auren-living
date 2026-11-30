import type { Metadata } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { activeTheme } from "@/theme/registry";

const playfairDisplay = Playfair_Display({
  variable: "--font-heading",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: `${activeTheme.identity.name} — ${activeTheme.identity.tagline}`,
    template: `%s | ${activeTheme.identity.name}`,
  },
  description: activeTheme.identity.description,
  icons: {
    icon: activeTheme.identity.favicons.svg || activeTheme.identity.favicons.ico,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${playfairDisplay.variable} ${plusJakartaSans.variable} h-full antialiased`}
      data-brand={activeTheme.id}
    >
      <body className="min-h-full flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
        <ThemeProvider initialBrandId={activeTheme.id}>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
