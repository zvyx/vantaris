import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MSC-03 · Condiciones Comerciales Especiales",
  description: "plataforma centralizada de condiciones comerciales especiales",
};

export default function DisenoPrincipal({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
