"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Building2, FileText, Layers, Search } from "lucide-react";
import { peticionApi } from "@/servicios/clienteApi";

interface ClienteAdminItem {
  codigo_sap: string;
  nombre_holding: string;
  razon_social: string;
  rut: string;
  estado: string;
}

interface ContratoAdminItem {
  id: string;
  cliente: string;
  numero_contrato: string;
  fecha_inicio: string;
  fecha_termino: string;
  estado: string;
}

interface ReglaAdminItem {
  id: string;
  cliente: string;
  servicio: string | null;
  familia_servicio: string;
  modalidad: string;
  valor_descuento: string | null;
  cuota_limite: number | null;
  cuota_consumida: number;
  vigencia_desde: string;
  vigencia_termino: string;
  creado_por_nombre?: string;
  supervisor_asignado_nombre?: string | null;
  aprobado_por_nombre?: string | null;
  estado: string;
}

interface ServicioAdminItem {
  codigo_servicio: string;
  nombre: string;
  familia: string;
  tarifa_base_usd: string;
}

interface PropiedadesInventario {
  version: number;
}

export function PanelInventarioAdmin({ version }: PropiedadesInventario) {
  const [pestana, setPestana] = useState<"clientes" | "condiciones" | "servicios">("clientes");
  const [clientes, setClientes] = useState<ClienteAdminItem[]>([]);
  const [contratos, setContratos] = useState<ContratoAdminItem[]>([]);
  const [reglas, setReglas] = useState<ReglaAdminItem[]>([]);
  const [servicios, setServicios] = useState<ServicioAdminItem[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  async function cargarInventario() {
    setError("");
    setCargando(true);
    const [resCli, resCtr, resReg, resSrv] = await Promise.all([
      peticionApi<ClienteAdminItem[]>("/clientes/"),
      peticionApi<ContratoAdminItem[]>("/contratos/"),
      peticionApi<ReglaAdminItem[]>("/reglas/"),
      peticionApi<{ results: ServicioAdminItem[] }>("/servicios/?limite=400"),
    ]);
    setCargando(false);

    if (!resCli.ok) {
      setError(resCli.error || "no se pudo cargar el inventario del sistema");
      return;
    }
    setClientes(resCli.datos || []);
    if (resCtr.ok && resCtr.datos) setContratos(resCtr.datos);
    if (resReg.ok && resReg.datos) setReglas(resReg.datos);
    if (resSrv.ok && resSrv.datos?.results) setServicios(resSrv.datos.results);
  }

  useEffect(() => {
    cargarInventario();
  }, [version]);

  const contratosPorCliente = useMemo(() => {
    const mapa = new Map<string, ContratoAdminItem[]>();
    for (const c of contratos) {
      const lista = mapa.get(c.cliente) || [];
      lista.push(c);
      mapa.set(c.cliente, lista);
    }
    return mapa;
  }, [contratos]);

  const texto = busqueda.trim().toLowerCase();

  const clientesFiltrados = texto
    ? clientes.filter((c) => {
        const ctrs = contratosPorCliente.get(c.codigo_sap) || [];
        return (
          c.codigo_sap.toLowerCase().includes(texto) ||
          c.nombre_holding.toLowerCase().includes(texto) ||
          c.razon_social.toLowerCase().includes(texto) ||
          c.rut.toLowerCase().includes(texto) ||
          ctrs.some((ct) => ct.numero_contrato.toLowerCase().includes(texto))
        );
      })
    : clientes;

  const reglasFiltradas = texto
    ? reglas.filter(
        (r) =>
          r.cliente.toLowerCase().includes(texto) ||
          (r.servicio || "").toLowerCase().includes(texto) ||
          r.familia_servicio.toLowerCase().includes(texto) ||
          (r.creado_por_nombre || "").toLowerCase().includes(texto) ||
          (r.supervisor_asignado_nombre || "").toLowerCase().includes(texto) ||
          r.estado.toLowerCase().includes(texto)
      )
    : reglas;

  const serviciosFiltrados = texto
    ? servicios.filter(
        (s) =>
          s.codigo_servicio.toLowerCase().includes(texto) ||
          s.nombre.toLowerCase().includes(texto) ||
          s.familia.toLowerCase().includes(texto)
      )
    : servicios;

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPestana("clientes")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 ${
              pestana === "clientes"
                ? "bg-[#0F2A4A] text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Clientes y Contratos ({clientes.length} / {contratos.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPestana("condiciones")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 ${
              pestana === "condiciones"
                ? "bg-[#0F2A4A] text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Condiciones ({reglas.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setPestana("servicios")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 ${
              pestana === "servicios"
                ? "bg-[#0F2A4A] text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Catalogo de Servicios ({servicios.length})</span>
          </button>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" aria-hidden="true" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar SAP, empresa, contrato o servicio..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {cargando ? (
        <p className="text-xs text-slate-500 py-6 text-center">Cargando datos del sistema...</p>
      ) : (
        <div className="overflow-x-auto max-h-80 overflow-y-auto border border-slate-100 rounded-lg">
          {pestana === "clientes" && (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50">
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 px-3">Codigo SAP</th>
                  <th className="py-2 px-3">Holding</th>
                  <th className="py-2 px-3">Razon Social</th>
                  <th className="py-2 px-3">RUT</th>
                  <th className="py-2 px-3">Estado</th>
                  <th className="py-2 px-3">Contratos Marco</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clientesFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No hay clientes que coincidan con el filtro.
                    </td>
                  </tr>
                ) : (
                  clientesFiltrados.map((c) => {
                    const ctrs = contratosPorCliente.get(c.codigo_sap) || [];
                    return (
                      <tr key={c.codigo_sap} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono font-semibold text-[#0F2A4A]">{c.codigo_sap}</td>
                        <td className="py-2 px-3 text-slate-700">{c.nombre_holding}</td>
                        <td className="py-2 px-3 font-medium text-slate-800">{c.razon_social}</td>
                        <td className="py-2 px-3 font-mono text-slate-600">{c.rut}</td>
                        <td className="py-2 px-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full font-semibold ${
                              c.estado === "ACTIVO"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {c.estado}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {ctrs.length === 0
                            ? "Sin contratos"
                            : ctrs.map((ct) => `${ct.numero_contrato} (${ct.estado})`).join(", ")}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {pestana === "condiciones" && (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50">
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 px-3">SAP</th>
                  <th className="py-2 px-3">Alcance</th>
                  <th className="py-2 px-3">Modalidad</th>
                  <th className="py-2 px-3">Vigencia</th>
                  <th className="py-2 px-3">Creador</th>
                  <th className="py-2 px-3">Supervisor</th>
                  <th className="py-2 px-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reglasFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500">
                      No hay condiciones que coincidan con el filtro.
                    </td>
                  </tr>
                ) : (
                  reglasFiltradas.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-semibold text-[#0F2A4A]">{r.cliente}</td>
                      <td className="py-2 px-3">{r.servicio || r.familia_servicio || "Todos los servicios"}</td>
                      <td className="py-2 px-3">
                        {r.modalidad === "FREE_100" && "100% Free"}
                        {r.modalidad === "DESCUENTO_PCT" && `${r.valor_descuento}% Descuento`}
                        {r.modalidad === "CUOTA_CANTIDAD" && `Cuota ${r.cuota_consumida}/${r.cuota_limite}`}
                      </td>
                      <td className="py-2 px-3 text-slate-600">
                        {r.vigencia_desde} al {r.vigencia_termino}
                      </td>
                      <td className="py-2 px-3 text-slate-700">{r.creado_por_nombre || "-"}</td>
                      <td className="py-2 px-3 text-slate-700">
                        {r.supervisor_asignado_nombre || r.aprobado_por_nombre || "Sin asignar"}
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full font-semibold ${
                            r.estado === "APROBADA"
                              ? "bg-emerald-100 text-emerald-800"
                              : r.estado === "RECHAZADA" || r.estado === "REVOCADA"
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {r.estado === "BORRADOR" ? "EN REVISION" : r.estado}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {pestana === "servicios" && (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50">
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 px-3">Codigo</th>
                  <th className="py-2 px-3">Nombre del Servicio</th>
                  <th className="py-2 px-3">Familia</th>
                  <th className="py-2 px-3 text-right">Tarifa Base (USD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {serviciosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500">
                      No hay servicios que coincidan con el filtro.
                    </td>
                  </tr>
                ) : (
                  serviciosFiltrados.map((s) => (
                    <tr key={s.codigo_servicio} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-semibold text-[#0F2A4A]">
                        {s.codigo_servicio}
                      </td>
                      <td className="py-2 px-3 text-slate-800">{s.nombre}</td>
                      <td className="py-2 px-3 text-slate-600">{s.familia}</td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-slate-700">
                        US$ {s.tarifa_base_usd}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}
