"use client";

import { FormEvent, useEffect, useState } from "react";
import { Calculator, Download, AlertCircle, History } from "lucide-react";
import { MarcoAplicacion } from "@/componentes/MarcoAplicacion";
import { descargarCsvApi, peticionApi } from "@/servicios/clienteApi";
import { esquemaSimulacion } from "@/servicios/esquemas";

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

interface EventoAuditoria {
  id: string;
  codigo_sap: string;
  accion: string;
  usuario_nombre: string;
  observaciones: string;
  creado_en: string;
}

export default function PaginaSimuladorReportes() {
  const [resultado, setResultado] = useState<ResultadoSimulacion | null>(null);
  const [eventos, setEventos] = useState<EventoAuditoria[]>([]);
  const [errorSim, setErrorSim] = useState("");
  const [errorExport, setErrorExport] = useState("");
  const [sapExportar, setSapExportar] = useState("");
  const [simulando, setSimulando] = useState(false);

  async function cargarAuditoria() {
    const res = await peticionApi<EventoAuditoria[]>("/auditoria/ciclo-vida/");
    if (res.ok && res.datos) {
      setEventos(res.datos);
    }
  }

  useEffect(() => {
    cargarAuditoria();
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

  async function manejarExportacionCsv() {
    setErrorExport("");
    const query = sapExportar.trim() ? `?codigo_sap=${encodeURIComponent(sapExportar.trim())}` : "";
    const res = await descargarCsvApi(`/auditoria/exportar-csv/${query}`);
    if (!res.ok) {
      setErrorExport(res.error || "no autorizado para exportar reportes");
    }
  }

  return (
    <MarcoAplicacion
      titulo="Simulador Tarifario y Reportes"
      subtitulo="Prueba determinista de precedencia sin descontar cuotas y exportacion controlada por cartera"
    >
      {/* tarjeta 1: simulador */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Calculator className="w-4 h-4 text-[#0F2A4A]" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[#0F2A4A]">Simulador de Evaluacion (Dry-Run)</h2>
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
              <span className="text-slate-500 block">Nivel Precedencia</span>
              <strong className="text-slate-800">{resultado.nivel_precedencia || "Tarifa base"}</strong>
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

      {/* tarjeta 2: auditoria y exportacion controlada */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#0F2A4A]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#0F2A4A]">Bitacora de Ciclo de Vida (Append-Only)</h2>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={10}
              value={sapExportar}
              onChange={(e) => setSapExportar(e.target.value)}
              placeholder="SAP filtro exportacion"
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={manejarExportacionCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        {errorExport && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorExport}</span>
          </div>
        )}

        {eventos.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No hay eventos de auditoria visibles para su sesion actual.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 px-3">Fecha</th>
                  <th className="py-2 px-3">SAP</th>
                  <th className="py-2 px-3">Accion</th>
                  <th className="py-2 px-3">Usuario</th>
                  <th className="py-2 px-3">Observaciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {eventos.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2 px-3 text-slate-500">{ev.creado_en.slice(0, 19).replace("T", " ")}</td>
                    <td className="py-2 px-3 font-mono font-semibold text-[#0F2A4A]">{ev.codigo_sap}</td>
                    <td className="py-2 px-3 font-semibold">{ev.accion}</td>
                    <td className="py-2 px-3">{ev.usuario_nombre}</td>
                    <td className="py-2 px-3 text-slate-600">{ev.observaciones || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </MarcoAplicacion>
  );
}
