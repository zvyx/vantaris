"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, CheckCircle2, FileSpreadsheet, AlertTriangle, ArrowRight } from "lucide-react";
import { MarcoAplicacion } from "@/componentes/MarcoAplicacion";
import { obtenerSesion, peticionApi, SesionUsuario } from "@/servicios/clienteApi";

interface EstadoSalud {
  estado: string;
  base_relacional: { conectado: boolean };
  base_documental: { conectado: boolean };
}

interface ReglaResumen {
  id: string;
  estado: string;
}

export default function PaginaResumen() {
  const [sesion, setSesion] = useState<SesionUsuario | null>(null);
  const [salud, setSalud] = useState<EstadoSalud | null>(null);
  const [conteos, setConteos] = useState({ total: 0, borrador: 0, aprobadas: 0, rechazadas: 0 });
  const [errorRed, setErrorRed] = useState("");

  useEffect(() => {
    const sesionActual = obtenerSesion();
    setSesion(sesionActual);

    async function cargarResumen() {
      const resSalud = await peticionApi<EstadoSalud>("/salud/", {}, false);
      if (resSalud.ok && resSalud.datos) {
        setSalud(resSalud.datos);
      } else {
        setErrorRed(resSalud.error || "no fue posible consultar el estado del backend");
      }

      if (sesionActual) {
        const resReglas = await peticionApi<ReglaResumen[]>("/reglas/");
        if (resReglas.ok && Array.isArray(resReglas.datos)) {
          const lista = resReglas.datos;
          setConteos({
            total: lista.length,
            borrador: lista.filter((r) => r.estado === "BORRADOR").length,
            aprobadas: lista.filter((r) => r.estado === "APROBADA").length,
            rechazadas: lista.filter((r) => r.estado === "RECHAZADA").length,
          });
        }
      }
    }

    cargarResumen();
  }, []);

  return (
    <MarcoAplicacion
      titulo="Panel General · MSC-03"
      subtitulo="Control centralizado de condiciones comerciales especiales y estado de integracion"
    >
      {errorRed && (
        <div
          role="alert"
          className="flex items-center gap-2.5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm"
        >
          <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{errorRed}</span>
        </div>
      )}

      {!sesion && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#0F2A4A]">Inicie sesion para gestionar reglas</h2>
            <p className="text-sm text-slate-600 mt-1">
              El acceso a condiciones, aprobaciones 4 ojos, simulador y reportes esta protegido por roles.
            </p>
          </div>
          <Link
            href="/ingreso"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F2A4A] text-white text-sm font-semibold hover:bg-slate-800 shrink-0"
          >
            <span>Ir a ingresar</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </section>
      )}

      {/* tarjetas de estado tecnico e indicadores */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Estado Backend API</span>
            <Activity className="w-4 h-4 text-[#0F2A4A]" aria-hidden="true" />
          </div>
          <p className="text-xl font-bold text-[#0F2A4A] mt-2">
            {salud ? salud.estado.toUpperCase() : "SIN CONEXION"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            SQL: {salud?.base_relacional.conectado ? "OK" : "Pendiente"} · Mongo:{" "}
            {salud?.base_documental.conectado ? "OK" : "Sin ping"}
          </p>
        </article>

        <article className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Reglas en Sistema</span>
            <FileSpreadsheet className="w-4 h-4 text-blue-600" aria-hidden="true" />
          </div>
          <p className="text-xl font-bold text-slate-900 mt-2">{conteos.total}</p>
          <p className="text-xs text-slate-500 mt-1">
            Linea base meta Excel: 420 condiciones
          </p>
        </article>

        <article className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pendientes Visado (4 Ojos)</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="text-xl font-bold text-amber-600 mt-2">{conteos.borrador}</p>
          <p className="text-xs text-slate-500 mt-1">En espera de Supervisor Comercial</p>
        </article>

        <article className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Reglas Aprobadas Vigentes</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="text-xl font-bold text-emerald-700 mt-2">{conteos.aprobadas}</p>
          <p className="text-xs text-slate-500 mt-1">
            Rechazadas con motivo: {conteos.rechazadas}
          </p>
        </article>
      </div>

      {/* tarjetas de flujos principales */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F2A4A]">1. Gestion de Condiciones</h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Busqueda por Codigo SAP (10 digitos), seleccion de contrato marco y creacion de reglas
              en estado borrador sobre el catalogo de 400 servicios.
            </p>
          </div>
          <Link
            href="/condiciones"
            className="text-xs font-semibold text-[#0F2A4A] hover:underline inline-flex items-center gap-1"
          >
            <span>Abrir modulo</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </article>

        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F2A4A]">2. Bandeja 4 Ojos</h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Revision del Supervisor Comercial para aprobar reglas o rechazarlas ingresando una
              observacion obligatoria registrada en auditoria.
            </p>
          </div>
          <Link
            href="/aprobaciones"
            className="text-xs font-semibold text-[#0F2A4A] hover:underline inline-flex items-center gap-1"
          >
            <span>Revisar bandeja</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </article>

        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F2A4A]">3. Simulador y Auditoria</h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Prueba de precedencia determinista sin descontar cuotas, consulta de logs de consumo y
              exportacion CSV controlada por cartera.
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
