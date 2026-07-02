import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "YoruNote",
  description: "Learn, read, and feel Yorushika songs while listening on Spotify.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
