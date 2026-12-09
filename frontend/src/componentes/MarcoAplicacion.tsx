"use client";

import { ReactNode, useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { BarraLateral } from "@/componentes/BarraLateral";
import { obtenerSesion, SesionUsuario } from "@/servicios/clienteApi";

interface PropiedadesMarco {
  titulo: string;
  subtitulo?: string;
  children: ReactNode;
}

export function MarcoAplicacion({ titulo, subtitulo, children }: PropiedadesMarco) {
  const [sesion, setSesion] = useState<SesionUsuario | null>(null);
  const [menuMovil, setMenuMovil] = useState(false);

  useEffect(() => {
    setSesion(obtenerSesion());
  }, []);

  return (
    <div className="min-h-screen flex bg-slate-50">
      <BarraLateral
        sesion={sesion}
        abiertaMovil={menuMovil}
        cerrarMovil={() => setMenuMovil(false)}
      />

      {menuMovil && (
        <div
          onClick={() => setMenuMovil(false)}
          className="fixed inset-0 z-30 bg-slate-950/40 md:hidden"
          aria-hidden="true"
        />
      )}

      {/* area principal con scroll independiente a la derecha de la barra fija de 260px */}
      <div className="flex-1 md:pl-[260px] flex flex-col min-w-0 h-screen overflow-hidden">
        <header className="shrink-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMenuMovil(true)}
              aria-label="abrir menu lateral"
              className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-[#0F2A4A] tracking-tight truncate">
                {titulo}
              </h1>
              {subtitulo && (
                <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitulo}</p>
              )}
            </div>
          </div>

          {sesion && (
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
              {sesion.rol === "ASISTENTE"
                ? "Asistente Comercial"
                : sesion.rol === "SUPERVISOR"
                ? "Supervisor Comercial"
                : "Administrador TI"}
            </span>
          )}
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-6xl mx-auto space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
