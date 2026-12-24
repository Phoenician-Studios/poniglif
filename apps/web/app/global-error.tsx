"use client";

import { ErrorMessage } from "../components/messages";
import { fontVariables } from "./fonts";
import "./globals.css";

type GlobalErrorProps = {
  retry: () => void;
};

/** Replaces the whole page when the frame around every page breaks. */
const GlobalError = ({ retry }: GlobalErrorProps) => (
  <html lang="en" className={fontVariables}>
    <body className="font-sans antialiased">
      <title>Something went wrong | Poniglif</title>
      <main id="content" tabIndex={-1} className="relative min-h-dvh">
        <ErrorMessage
          text="The site didn’t load. Check your connection and try again."
          onRetry={retry}
        />
      </main>
    </body>
  </html>
);

export default GlobalError;
