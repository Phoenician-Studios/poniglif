import type { Metadata } from "next";
import type { ReactNode } from "react";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Poniglif", template: "%s | Poniglif" },
  description: "Track your One Piece card collection and build decks.",
};

type RootLayoutProps = {
  children: ReactNode;
};

const RootLayout = ({ children }: RootLayoutProps) => (
  <html lang="en" className={fontVariables}>
    <body className="font-sans antialiased">{children}</body>
  </html>
);

export default RootLayout;
