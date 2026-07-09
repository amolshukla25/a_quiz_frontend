import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AQuiz | AI-Powered Assessment, Deep Analytics & Rank Prediction",
  description: "Experience the next generation of competitive exam testing. Get instant evaluation, granular time & accuracy analytics, smart AI weakness detection, and AIR rank predictions.",
  keywords: ["AQuiz", "EdTech", "AI Assessment", "Rank Prediction", "Test Analytics", "JEE Preparation", "AI Tutor"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
       
      </head>
      <title></title>
      <body>
        <div className="gradient-bg purple-glow"></div>
        <div className="gradient-bg cyan-glow"></div>
        {children}
      </body>
    </html>
  );
}
