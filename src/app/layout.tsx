import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pokedle — Угадай покемона дня",
  description: "Четыре ежедневных режима угадывания Pokémon. Новые загадки каждый день.",
  applicationName: "Pokedle",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ru">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&family=Pixelify+Sans:wght@400;500;600;700&family=Roboto+Mono:wght@500;600;700&display=swap"
        />
        <link rel="stylesheet" href="https://cdn.plecido.com/1.1.0/pixel.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
