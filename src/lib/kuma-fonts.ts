import { Plus_Jakarta_Sans, Instrument_Serif } from 'next/font/google';

export const kumaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-kuma-sans',
  display: 'swap',
});

export const kumaEditorialItalic = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['italic'],
  variable: '--font-kuma-display-italic',
  display: 'swap',
});