import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/shell";

export const metadata: Metadata = {
  title: "Vehicle Expense Manager",
  description: "Local vehicle expense management",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
