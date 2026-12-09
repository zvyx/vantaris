"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  KeyRound,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AccesoSistema } from "@/componentes/AccesoSistema";
import { MarcoAplicacion } from "@/componentes/MarcoAplicacion";
import { obtenerSesion, peticionApi, SesionUsuario } from "@/servicios/clienteApi";

interface ReglaResumen {
  id: string;
  estado: string;
}

export default function PaginaResumen() {
  const [sesion, setSesion] = useState<SesionUsuario | null>(null);
  const [verificado, setVerificado] = useState(false);
  const [disparador, setDisparador] = useState(0);
  const [conteos, setConteos] = useState({ total: 0, borrador: 0, aprobadas: 0, rechazadas: 0 });
  const [errorCarga, setErrorCarga] = useState("");

  useEffect(() => {
    const sesionActual = obtenerSesion();
    setSesion(sesionActual);
    setVerificado(true);
    setErrorCarga("");

    if (!sesionActual || sesionActual.rol === "ADMINISTRADOR") {
      return;
    }

    async function cargarResumenComercial() {
      const resReglas = await peticionApi<ReglaResumen[]>("/reglas/");
      if (resReglas.ok && Array.isArray(resReglas.datos)) {
        const lista = resReglas.datos;
        setConteos({
          total: lista.length,
          borrador: lista.filter((r) => r.estado === "BORRADOR").length,
          aprobadas: lista.filter((r) => r.estado === "APROBADA").length,
          rechazadas: lista.filter((r) => r.estado === "RECHAZADA").length,
        });
      } else if (!resReglas.ok) {
        setErrorCarga(resReglas.error || "no fue posible cargar el resumen de condiciones");
      }
    }

    cargarResumenComercial();
  }, [disparador]);

  if (!verificado) {
    return <main className="min-h-screen bg-slate-100" />;
  }

  // sin sesion activa muestra directamente la seleccion de tipo de usuario para iniciar sesion
  if (!sesion) {
    return <AccesoSistema alIniciarSesion={() => setDisparador((n) => n + 1)} />;
  }

  if (sesion.rol === "ADMINISTRADOR") {
    return (
      <MarcoAplicacion
        titulo="Panel de Administracion"
        subtitulo="Gestion de cuentas de usuario y llaves de integracion para facturacion"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
            <div className="flex items-start gap-3">
              <span className="p-2.5 rounded-lg bg-[#0F2A4A]/5 text-[#0F2A4A]">
                <Users className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#0F2A4A]">Cuentas de Usuario y Perfiles</h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Cree cuentas nuevas, asigne o modifique perfiles de acceso y desactive usuarios
                  que ya no requieran ingreso a la plataforma.
                </p>
              </div>
            </div>
            <Link
              href="/administracion"
              className="text-xs font-semibold text-[#0F2A4A] hover:underline inline-flex items-center gap-1"
            >
              <span>Ir a Administracion</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </article>

          <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
            <div className="flex items-start gap-3">
              <span className="p-2.5 rounded-lg bg-amber-50 text-amber-700">
                <KeyRound className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#0F2A4A]">Llaves de Facturacion</h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Rote y consulte la vigencia de las credenciales utilizadas por el sistema externo
                  de facturacion.
                </p>
              </div>
            </div>
            <Link
              href="/administracion"
              className="text-xs font-semibold text-[#0F2A4A] hover:underline inline-flex items-center gap-1"
            >
              <span>Gestionar credenciales</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </article>
        </div>

        <section className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-3 text-xs text-slate-600">
          <ShieldCheck className="w-5 h-5 text-[#0F2A4A] shrink-0" aria-hidden="true" />
          <span>
            Su perfil de Administrador TI gestiona exclusivamente cuentas y credenciales. La creacion y
            aprobacion de condiciones comerciales corresponde a los roles comerciales.
          </span>
        </section>
      </MarcoAplicacion>
    );
  }

  const esSupervisor = sesion.rol === "SUPERVISOR";

  return (
    <MarcoAplicacion
      titulo="Panel Comercial · MSC-03"
      subtitulo="Resumen de condiciones comerciales especiales vigentes y en revision"
    >
      {errorCarga && (
        <div
          role="alert"
          className="flex items-center gap-2.5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm"
        >
          <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{errorCarga}</span>
        </div>
      )}

      {/* indicadores comerciales limpios sin detalles tecnicos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total de Condiciones</span>
            <FileSpreadsheet className="w-4 h-4 text-[#0F2A4A]" aria-hidden="true" />
          </div>
          <p className="text-xl font-bold text-[#0F2A4A] mt-2">{conteos.total}</p>
          <p className="text-xs text-slate-500 mt-1">Condiciones activas en cartera</p>
        </article>

        <article className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pendientes de Revision</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="text-xl font-bold text-amber-600 mt-2">{conteos.borrador}</p>
          <p className="text-xs text-slate-500 mt-1">En espera de autorizacion del Supervisor</p>
        </article>

        <article className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Aprobadas Vigentes</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="text-xl font-bold text-emerald-700 mt-2">{conteos.aprobadas}</p>
          <p className="text-xs text-slate-500 mt-1">Disponibles para facturacion</p>
        </article>

        <article className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Rechazadas</span>
            <AlertTriangle className="w-4 h-4 text-red-600" aria-hidden="true" />
          </div>
          <p className="text-xl font-bold text-red-700 mt-2">{conteos.rechazadas}</p>
          <p className="text-xs text-slate-500 mt-1">Con observaciones registradas</p>
        </article>
      </div>

      {/* accesos filtrados segun el rol activo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F2A4A]">
              {esSupervisor ? "Condiciones Registradas" : "1. Crear Condicion Comercial"}
            </h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {esSupervisor
                ? "Consulte las condiciones activas por cliente SAP y revoque reglas aprobadas cuando corresponda."
                : "Busque clientes por Codigo SAP, seleccione su contrato marco y registre nuevas condiciones en borrador."}
            </p>
          </div>
          <Link
            href="/condiciones"
            className="text-xs font-semibold text-[#0F2A4A] hover:underline inline-flex items-center gap-1"
          >
            <span>{esSupervisor ? "Consultar condiciones" : "Abrir formulario"}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </article>

        {esSupervisor && (
          <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[#0F2A4A]">Aprobaciones Pendientes</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Revise los borradores ingresados y decida su aprobacion o rechazo con observacion obligatoria.
              </p>
            </div>
            <Link
              href="/aprobaciones"
              className="text-xs font-semibold text-[#0F2A4A] hover:underline inline-flex items-center gap-1"
            >
              <span>Revisar pendientes</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </article>
        )}

        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F2A4A]">Simulador y Reportes</h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Simule el calculo de tarifas sin generar cobros, revise el historial de cambios y exporte reportes CSV.
            </p>
          </div>
          <Link
            href="/simulador-reportes"
            className="text-xs font-semibold text-[#0F2A4A] hover:underline inline-flex items-center gap-1"
          >
            <span>Ir al simulador</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </article>
      </div>
    </MarcoAplicacion>
  );
}
