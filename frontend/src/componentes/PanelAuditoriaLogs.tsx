"use client";

import { useEffect, useState } from "react";
import { Activity, AlertCircle, Download, History, RefreshCw } from "lucide-react";
import { descargarCsvApi, peticionApi } from "@/servicios/clienteApi";

const ETIQUETAS_ALCANCE: Record<string, string> = {
  ESPECIFICO_SERVICIO: "Servicio especifico",
  FAMILIA_SERVICIO: "Familia de servicios",
  GLOBAL_CLIENTE: "Todos los servicios del cliente",
};

interface EventoAuditoria {
  id: string;
  codigo_sap: string;
  accion: string;
  usuario_nombre: string;
  observaciones: string;
  creado_en: string;
}

interface LogConsumo {
  transaccion_id?: string;
  sistema_consumidor?: string;
  entrada?: {
    codigo_sap?: string;
    codigo_servicio?: string;
  };
  evaluacion?: {
    aplicada?: boolean;
    motivo?: string;
    nivel_precedencia?: string;
    tarifa_base_usd?: number;
    descuento_pct?: number;
    tarifa_final_usd?: number;
  };
  estado_http?: number;
  fecha?: string;
}

interface PropiedadesPanelAuditoria {
  permitirExportarCsv: boolean;
  tituloHistorial?: string;
  tituloConsumos?: string;
}

export function PanelAuditoriaLogs({
  permitirExportarCsv,
  tituloHistorial = "Historial de Cambios en Condiciones",
  tituloConsumos = "Evaluaciones del Sistema de Facturacion",
}: PropiedadesPanelAuditoria) {
  const [eventos, setEventos] = useState<EventoAuditoria[]>([]);
  const [errorExport, setErrorExport] = useState("");
  const [sapExportar, setSapExportar] = useState("");
  const [consumos, setConsumos] = useState<LogConsumo[]>([]);
  const [sapConsumos, setSapConsumos] = useState("");
  const [cargandoConsumos, setCargandoConsumos] = useState(false);
  const [errorConsumos, setErrorConsumos] = useState("");

  async function cargarAuditoria() {
    const res = await peticionApi<EventoAuditoria[]>("/auditoria/ciclo-vida/");
    if (res.ok && res.datos) {
      setEventos(res.datos);
    }
  }

  async function cargarConsumos(sapFiltro = sapConsumos) {
    setErrorConsumos("");
    setCargandoConsumos(true);
    const query = sapFiltro.trim() ? `?codigo_sap=${encodeURIComponent(sapFiltro.trim())}` : "";
    const res = await peticionApi<LogConsumo[]>(`/auditoria/consumos/${query}`);
    setCargandoConsumos(false);

    if (!res.ok) {
      setErrorConsumos(res.error || "no fue posible consultar los logs de consumo");
      return;
    }
    setConsumos(res.datos || []);
  }

  useEffect(() => {
    cargarAuditoria();
    cargarConsumos("");
  }, []);

  async function manejarExportacionCsv() {
    setErrorExport("");
    const query = sapExportar.trim() ? `?codigo_sap=${encodeURIComponent(sapExportar.trim())}` : "";
    const res = await descargarCsvApi(`/auditoria/exportar-csv/${query}`);
    if (!res.ok) {
      setErrorExport(res.error || "no autorizado para exportar reportes");
    }
  }

  return (
    <div className="space-y-6">
      {/* historial de ciclo de vida en postgresql */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#0F2A4A]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#0F2A4A]">{tituloHistorial}</h2>
          </div>

          {permitirExportarCsv && (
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors duration-150"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Exportar CSV</span>
              </button>
            </div>
          )}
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

      {/* logs de evaluaciones externas en mongodb */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#0F2A4A]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#0F2A4A]">{tituloConsumos}</h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              cargarConsumos(sapConsumos);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              maxLength={10}
              value={sapConsumos}
              onChange={(e) => setSapConsumos(e.target.value)}
              placeholder="Filtrar por Codigo SAP..."
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
            />
            <button
              type="submit"
              disabled={cargandoConsumos}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F2A4A] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-60 transition-colors duration-150"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${cargandoConsumos ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{cargandoConsumos ? "Consultando..." : "Consultar"}</span>
            </button>
          </form>
        </div>

        {errorConsumos && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorConsumos}</span>
          </div>
        )}

        {consumos.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            Aun no hay evaluaciones enviadas por el sistema externo de Facturacion. Esta seccion
            solo registra cobros externos reales, no simulaciones ni creacion de condiciones.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 px-3">Fecha</th>
                  <th className="py-2 px-3">SAP / Servicio</th>
                  <th className="py-2 px-3">Resultado</th>
                  <th className="py-2 px-3">Tarifa (USD)</th>
                  <th className="py-2 px-3">Sistema Origen</th>
                  <th className="py-2 px-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {consumos.map((log, idx) => {
                  const aplicada = Boolean(log.evaluacion?.aplicada);
                  const fechaTexto = log.fecha
                    ? String(log.fecha).slice(0, 19).replace("T", " ")
                    : "-";
                  const alcanceLegible =
                    (log.evaluacion?.nivel_precedencia &&
                      ETIQUETAS_ALCANCE[log.evaluacion.nivel_precedencia]) ||
                    "";
                  return (
                    <tr key={log.transaccion_id || `log-${idx}`} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-slate-500 whitespace-nowrap">{fechaTexto}</td>
                      <td className="py-2 px-3">
                        <span className="font-mono font-semibold text-[#0F2A4A]">
                          {log.entrada?.codigo_sap || "-"}
                        </span>
                        <span className="text-slate-500 block font-mono">
                          {log.entrada?.codigo_servicio || "-"}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full font-semibold ${
                            aplicada
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {aplicada ? "APLICADA" : log.evaluacion?.motivo || "SIN DESCUENTO"}
                        </span>
                        {alcanceLegible && (
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            {alcanceLegible}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                        {log.evaluacion?.tarifa_final_usd !== undefined ? (
                          <>
                            <strong>US$ {log.evaluacion.tarifa_final_usd}</strong>
                            <span className="text-slate-400 ml-1">
                              (base {log.evaluacion.tarifa_base_usd}, -{log.evaluacion.descuento_pct}%)
                            </span>
                          </>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-600">
                        <span className="block">{log.sistema_consumidor || "Facturacion"}</span>
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-700">
                        {log.estado_http === 200 ? "Procesada" : "Con observacion"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
