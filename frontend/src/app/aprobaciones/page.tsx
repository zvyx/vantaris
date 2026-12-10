"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Inbox, ShieldAlert, XCircle } from "lucide-react";
import { MarcoAplicacion } from "@/componentes/MarcoAplicacion";
import { obtenerSesion, peticionApi, SesionUsuario } from "@/servicios/clienteApi";

interface ReglaPendiente {
  id: string;
  cliente: string;
  servicio: string | null;
  familia_servicio: string;
  modalidad: string;
  valor_descuento: string | null;
  cuota_limite: number | null;
  vigencia_desde: string;
  vigencia_termino: string;
  creado_por_nombre: string;
  estado: string;
}

export default function PaginaAprobaciones() {
  const [pendientes, setPendientes] = useState<ReglaPendiente[]>([]);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [reglaRechazo, setReglaRechazo] = useState<string | null>(null);
  const [motivoRechazo, setMotivoRechazo] = useState("");
  const [procesando, setProcesando] = useState(false);
  const [rolUsuario, setRolUsuario] = useState<SesionUsuario["rol"] | null>(null);
  const [verificado, setVerificado] = useState(false);

  async function cargarPendientes() {
    setError("");
    const res = await peticionApi<ReglaPendiente[]>("/reglas/?estado=BORRADOR");
    if (!res.ok) {
      setError(res.error || "no fue posible cargar la bandeja de aprobaciones");
      return;
    }
    setPendientes(res.datos || []);
  }

  useEffect(() => {
    const sesion = obtenerSesion();
    setRolUsuario(sesion?.rol || null);
    setVerificado(true);
    if (sesion?.rol === "SUPERVISOR") {
      cargarPendientes();
    }
  }, []);

  async function aprobar(id: string) {
    setError("");
    setMensaje("");
    setProcesando(true);
    const res = await peticionApi(`/reglas/${id}/aprobar/`, { method: "POST" });
    setProcesando(false);

    if (!res.ok) {
      setError(res.error || "no se pudo aprobar la condicion");
      return;
    }
    setMensaje("Condicion aprobada y disponible para facturacion.");
    cargarPendientes();
  }

  async function confirmarRechazo() {
    if (!reglaRechazo) return;
    if (!motivoRechazo.trim()) {
      setError("debe escribir una observacion obligatoria para rechazar la regla");
      return;
    }
    setError("");
    setMensaje("");
    setProcesando(true);
    const res = await peticionApi(`/reglas/${reglaRechazo}/rechazar/`, {
      method: "POST",
      body: JSON.stringify({ observaciones: motivoRechazo.trim() }),
    });
    setProcesando(false);

    if (!res.ok) {
      setError(res.error || "no se pudo rechazar la condicion");
      return;
    }
    setMensaje("Condicion rechazada con las observaciones ingresadas.");
    setReglaRechazo(null);
    setMotivoRechazo("");
    cargarPendientes();
  }

  return (
    <MarcoAplicacion
      titulo="Aprobaciones Pendientes"
      subtitulo="Revision del Supervisor Comercial para autorizar o rechazar condiciones antes de su vigencia"
    >
      {verificado && rolUsuario !== "SUPERVISOR" ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 mx-auto text-amber-600" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[#0F2A4A]">Acceso exclusivo del Supervisor Comercial</h2>
          <p className="text-xs text-slate-600">
            Solo el Supervisor Comercial puede aprobar o rechazar condiciones comerciales pendientes.
          </p>
        </section>
      ) : (
        <>
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {mensaje && (
        <div className="flex items-start gap-2.5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{mensaje}</span>
        </div>
      )}

      {/* modal simple para ingresar observacion de rechazo obligatoria */}
      {reglaRechazo && (
        <section className="bg-white border-2 border-red-300 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-red-800">Indique motivo de rechazo (obligatorio)</h2>
          <textarea
            rows={3}
            value={motivoRechazo}
            onChange={(e) => setMotivoRechazo(e.target.value)}
            placeholder="ej. falta respaldo del acuerdo comercial firmado por el cliente"
            className="w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setReglaRechazo(null);
                setMotivoRechazo("");
              }}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={procesando}
              onClick={confirmarRechazo}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              {procesando ? "Procesando..." : "Confirmar rechazo"}
            </button>
          </div>
        </section>
      )}

      {pendientes.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-500 space-y-2">
          <Inbox className="w-8 h-8 mx-auto text-slate-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">Bandeja al dia</p>
          <p className="text-xs">No existen condiciones pendientes de revision.</p>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pendientes.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-[#0F2A4A]">
                    SAP {item.cliente}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">
                    {item.estado === "BORRADOR" ? "EN REVISION" : item.estado}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  <strong>Alcance:</strong> {item.servicio || item.familia_servicio || "Todos los servicios"}
                </p>
                <p className="text-xs text-slate-600">
                  <strong>Modalidad:</strong>{" "}
                  {item.modalidad === "FREE_100" && "100% Free"}
                  {item.modalidad === "DESCUENTO_PCT" && `${item.valor_descuento}% Descuento`}
                  {item.modalidad === "CUOTA_CANTIDAD" && `${item.cuota_limite} eventos gratis`}
                </p>
                <p className="text-xs text-slate-600">
                  <strong>Vigencia:</strong> {item.vigencia_desde} al {item.vigencia_termino}
                </p>
                <p className="text-xs text-slate-500">
                  <strong>Creado por:</strong> {item.creado_por_nombre}
                </p>
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={procesando}
                  onClick={() => aprobar(item.id)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Aprobar</span>
                </button>
                <button
                  type="button"
                  disabled={procesando}
                  onClick={() => {
                    setReglaRechazo(item.id);
                    setError("");
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold disabled:opacity-60"
                >
                  <XCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Rechazar</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
        </>
      )}
    </MarcoAplicacion>
  );
}
