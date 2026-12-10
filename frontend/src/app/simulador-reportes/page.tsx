"use client";

import { FormEvent, useEffect, useState } from "react";
import { AlertCircle, Calculator, ShieldAlert } from "lucide-react";
import { MarcoAplicacion } from "@/componentes/MarcoAplicacion";
import { PanelAuditoriaLogs } from "@/componentes/PanelAuditoriaLogs";
import { obtenerSesion, peticionApi, SesionUsuario } from "@/servicios/clienteApi";
import { esquemaSimulacion } from "@/servicios/esquemas";

const ETIQUETAS_ALCANCE: Record<string, string> = {
  ESPECIFICO_SERVICIO: "Servicio especifico",
  FAMILIA_SERVICIO: "Familia de servicios",
  GLOBAL_CLIENTE: "Todos los servicios del cliente",
};

interface ResultadoSimulacion {
  aplicada: boolean;
  motivo?: string;
  nivel_precedencia?: string;
  modalidad?: string;
  codigo_sap: string;
  codigo_servicio: string;
  tarifa_base_usd: number;
  descuento_pct: number;
  tarifa_final_usd: number;
}

export default function PaginaSimuladorReportes() {
  const [resultado, setResultado] = useState<ResultadoSimulacion | null>(null);
  const [errorSim, setErrorSim] = useState("");
  const [simulando, setSimulando] = useState(false);
  const [rolUsuario, setRolUsuario] = useState<SesionUsuario["rol"] | null>(null);
  const [verificado, setVerificado] = useState(false);

  useEffect(() => {
    const sesion = obtenerSesion();
    setRolUsuario(sesion?.rol || null);
    setVerificado(true);
  }, []);

  async function manejarSimulacion(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrorSim("");
    setResultado(null);

    const datos = new FormData(evento.currentTarget);
    const carga = {
      codigo_sap: String(datos.get("codigo_sap") || ""),
      codigo_servicio: String(datos.get("codigo_servicio") || ""),
      fecha_evento: String(datos.get("fecha_evento") || ""),
    };

    const validacion = esquemaSimulacion.safeParse(carga);
    if (!validacion.success) {
      setErrorSim(validacion.error.issues[0]?.message || "datos invalidos");
      return;
    }

    const cuerpoPeticion: Record<string, string> = {
      codigo_sap: validacion.data.codigo_sap,
      codigo_servicio: validacion.data.codigo_servicio,
    };
    if (validacion.data.fecha_evento) {
      cuerpoPeticion.fecha_evento = validacion.data.fecha_evento;
    }

    setSimulando(true);
    const res = await peticionApi<ResultadoSimulacion>("/reglas/simular/", {
      method: "POST",
      body: JSON.stringify(cuerpoPeticion),
    });
    setSimulando(false);

    if (!res.ok || !res.datos) {
      setErrorSim(res.error || "error al simular evaluacion");
      return;
    }
    setResultado(res.datos);
  }

  return (
    <MarcoAplicacion
      titulo="Simulador Tarifario y Reportes"
      subtitulo="Prueba previa de calculo sin afectar cuotas y consulta de historial comercial"
    >
      {verificado && rolUsuario === "ADMINISTRADOR" ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 mx-auto text-amber-600" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[#0F2A4A]">Modulo comercial restringido</h2>
          <p className="text-xs text-slate-600">
            El Administrador TI consulta y descarga la auditoria global desde la seccion Administracion.
          </p>
        </section>
      ) : (
        <>
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Calculator className="w-4 h-4 text-[#0F2A4A]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#0F2A4A]">Simulador de Tarifas (Prueba sin cobro)</h2>
            </div>

            {errorSim && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorSim}</span>
              </div>
            )}

            <form onSubmit={manejarSimulacion} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label htmlFor="sim_sap" className="block text-xs font-semibold text-slate-700 mb-1">
                  Codigo SAP
                </label>
                <input
                  id="sim_sap"
                  name="codigo_sap"
                  type="text"
                  maxLength={10}
                  placeholder="0001004589"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="sim_srv" className="block text-xs font-semibold text-slate-700 mb-1">
                  Codigo Servicio
                </label>
                <input
                  id="sim_srv"
                  name="codigo_servicio"
                  type="text"
                  placeholder="SERV-001"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="sim_fecha" className="block text-xs font-semibold text-slate-700 mb-1">
                  Fecha Evento (opcional)
                </label>
                <input
                  id="sim_fecha"
                  name="fecha_evento"
                  type="date"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={simulando}
                className="py-2.5 px-4 rounded-lg bg-[#0F2A4A] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-60"
              >
                {simulando ? "Calculando..." : "Simular calculo"}
              </button>
            </form>

            {resultado && (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-slate-500 block">Estado Regla</span>
                  <strong className="text-[#0F2A4A]">
                    {resultado.aplicada ? "DESCUENTO APLICADO" : resultado.motivo || "SIN REGLA"}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Alcance Aplicado</span>
                  <strong className="text-slate-800">
                    {(resultado.nivel_precedencia && ETIQUETAS_ALCANCE[resultado.nivel_precedencia]) ||
                      "Tarifa base"}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Tarifa Base / Descuento</span>
                  <strong className="text-slate-800">
                    US$ {resultado.tarifa_base_usd} (-{resultado.descuento_pct}%)
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Tarifa Final</span>
                  <strong className="text-emerald-700 text-sm">US$ {resultado.tarifa_final_usd}</strong>
                </div>
              </div>
            )}
          </section>

          {verificado && (
            <PanelAuditoriaLogs
              permitirExportarCsv={rolUsuario === "SUPERVISOR"}
              tituloHistorial={
                rolUsuario === "SUPERVISOR"
                  ? "Historial de Condiciones Asignadas o Visadas"
                  : "Historial de Mis Solicitudes"
              }
            />
          )}
        </>
      )}
    </MarcoAplicacion>
  );
}
