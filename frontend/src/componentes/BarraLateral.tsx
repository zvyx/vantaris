"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FilePlus2,
  CheckSquare,
  Calculator,
  ShieldCheck,
  LogOut,
  LogIn,
  X,
} from "lucide-react";
import { limpiarSesion, peticionApi, SesionUsuario } from "@/servicios/clienteApi";

interface PropiedadesBarra {
  sesion: SesionUsuario | null;
  abiertaMovil: boolean;
  cerrarMovil: () => void;
}

const ELEMENTOS_MENU = [
  { href: "/", etiqueta: "Inicio", icono: LayoutDashboard, roles: ["ASISTENTE", "SUPERVISOR", "ADMINISTRADOR"] },
  { href: "/condiciones", etiqueta: "Condiciones", icono: FilePlus2, roles: ["ASISTENTE", "SUPERVISOR"] },
  { href: "/aprobaciones", etiqueta: "Aprobaciones", icono: CheckSquare, roles: ["SUPERVISOR"] },
  { href: "/simulador-reportes", etiqueta: "Simulador y Reportes", icono: Calculator, roles: ["ASISTENTE", "SUPERVISOR"] },
  { href: "/administracion", etiqueta: "Administracion", icono: ShieldCheck, roles: ["ADMINISTRADOR"] },
];

const ETIQUETA_ROL: Record<SesionUsuario["rol"], string> = {
  ASISTENTE: "Asistente Comercial",
  SUPERVISOR: "Supervisor Comercial",
  ADMINISTRADOR: "Administrador TI",
};

export function BarraLateral({ sesion, abiertaMovil, cerrarMovil }: PropiedadesBarra) {
  const rutaActual = usePathname();
  const enrutador = useRouter();

  async function manejarCerrarSesion() {
    if (sesion) {
      await peticionApi("/usuarios/revocar-token/", { method: "POST" });
    }
    limpiarSesion();
    cerrarMovil();
    enrutador.push("/ingreso");
  }

  const elementosVisibles = sesion
    ? ELEMENTOS_MENU.filter((item) => item.roles.includes(sesion.rol))
    : ELEMENTOS_MENU.slice(0, 1);

  return (
    <aside
      aria-label="navegacion principal"
      className={`fixed inset-y-0 left-0 z-40 w-[260px] flex flex-col bg-[#0F2A4A] text-white border-r border-slate-800 transition-transform duration-200 md:translate-x-0 ${
        abiertaMovil ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      {/* cabecera de marca msc-03 */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
        <div>
          <span className="text-xs font-semibold tracking-wider uppercase text-amber-400">
            MSC Chile
          </span>
          <h2 className="text-base font-bold tracking-tight text-white mt-0.5">
            MSC-03 Condiciones
          </h2>
        </div>
        <button
          type="button"
          onClick={cerrarMovil}
          aria-label="cerrar menu lateral"
          className="md:hidden p-1.5 rounded-md text-slate-300 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* lista fija de navegacion con iconos y etiquetas */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {elementosVisibles.map((item) => {
          const Icono = item.icono;
          const activo = rutaActual === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={cerrarMovil}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                activo
                  ? "bg-white/15 text-amber-300 border border-white/15"
                  : "text-slate-200 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icono className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.etiqueta}</span>
            </Link>
          );
        })}
      </nav>

      {/* pie de barra con sesion activa y boton salir */}
      <div className="p-4 border-t border-white/10 bg-black/15">
        {sesion ? (
          <div className="space-y-3">
            <div className="text-xs">
              <p className="font-semibold text-white truncate">{sesion.usuario}</p>
              <p className="text-amber-300 mt-0.5">{ETIQUETA_ROL[sesion.rol] || sesion.rol}</p>
            </div>
            <button
              type="button"
              onClick={manejarCerrarSesion}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-red-500/20 text-slate-100 hover:text-red-200 border border-white/10 transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Cerrar sesion</span>
            </button>
          </div>
        ) : (
          <Link
            href="/ingreso"
            onClick={cerrarMovil}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors duration-150"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>Ingresar al sistema</span>
          </Link>
        )}
      </div>
    </aside>
  );
}
