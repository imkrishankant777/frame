import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Frame — Your thumbnail workspace",
  description:
    "A considered workspace for independent YouTube thumbnail designers.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
