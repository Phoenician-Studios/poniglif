import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Poniglif",
  description: "Track your One Piece card collection and build decks.",
};

type RootLayoutProps = {
  children: ReactNode;
};

const RootLayout = ({ children }: RootLayoutProps) => (
  <html lang="en">
    <body className="bg-canvas text-ink antialiased">{children}</body>
  </html>
);

export default RootLayout;
