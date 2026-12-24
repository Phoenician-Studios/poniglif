import type { Metadata } from "next";
import { connection } from "next/server";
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

const RootLayout = async ({ children }: RootLayoutProps) => {
  // Each visit gets its own code that lets our scripts run and no others, so
  // no page can be made ahead of time. See server/security-headers.ts.
  await connection();

  return (
    <html lang="en" className={fontVariables}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
};

export default RootLayout;
