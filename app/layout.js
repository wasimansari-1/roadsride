import { Archivo } from "next/font/google";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-archivo",
});

export const metadata = {
  metadataBase: new URL("https://roadsride.in"),
  title: "RoadsRide | Car & Bike Accessories – Drive Smart. Stay Safe.",
  description:
    "Shop premium car and bike accessories from RoadsRide: microfiber cleaning cloths, blind spot mirrors, magnetic phone holders, car perfumes and more. Cash on Delivery across India.",
  keywords: ["car accessories", "bike accessories", "microfiber cloth", "blind spot mirror", "car phone holder", "car perfume", "RoadsRide"],
  openGraph: {
    title: "RoadsRide | Car & Bike Accessories",
    description: "Premium car and bike accessories with Cash on Delivery across India.",
    images: ["/products/microfiber-1.jpg"],
    type: "website",
    locale: "en_IN",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f5c518",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
