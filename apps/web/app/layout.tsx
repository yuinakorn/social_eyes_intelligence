import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Social Eyes",
  description: "Facebook social listening dashboard",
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

