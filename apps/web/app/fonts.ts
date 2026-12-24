import { Dela_Gothic_One, Onest } from "next/font/google";

const onest = Onest({ subsets: ["latin"], variable: "--font-onest" });
const delaGothicOne = Dela_Gothic_One({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-dela-gothic-one",
});

/** Goes on <html>, so the font names in globals.css work. */
export const fontVariables = `${onest.variable} ${delaGothicOne.variable}`;
