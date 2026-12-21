import type { Metadata } from "next";
import { Rubik } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

// I'm aware this font doesn't match up to its variable.
const geistSans = Rubik({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  weight: "400",
});

// I'm aware this font doesn't match up to its variable.
const geistMono = Rubik({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Adventure Discovery",
  description: "Find your next Much Better Adventures trip",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
