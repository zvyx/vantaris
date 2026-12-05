"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, MailCheck, AlertCircle } from "lucide-react";
import { guardarSesion, peticionApi, SesionUsuario } from "@/servicios/clienteApi";
import { esquemaCodigoMfa, esquemaIngreso } from "@/servicios/esquemas";

interface RespuestaIngreso extends Partial<SesionUsuario> {
  requiere_mfa?: boolean;
  detalle?: string;
}

export default function PaginaIngreso() {
  const enrutador = useRouter();
  const [pasoMfa, setPasoMfa] = useState(false);
  const [usuarioPendiente, setUsuarioPendiente] = useState("");
  const [mensajeError, setMensajeError] = useState("");
  const [mensajeInfo, setMensajeInfo] = useState("");
  const [cargando, setCargando] = useState(false);

  async function manejarIngreso(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setMensajeError("");
    setMensajeInfo("");

    const datos = new FormData(evento.currentTarget);
    const carga = {
      usuario: String(datos.get("usuario") || ""),
      clave: String(datos.get("clave") || ""),
    };

    const validacion = esquemaIngreso.safeParse(carga);
    if (!validacion.success) {
      setMensajeError(validacion.error.issues[0]?.message || "datos invalidos");
      return;
    }

    setCargando(true);
    const res = await peticionApi<RespuestaIngreso>(
      "/usuarios/ingresar/",
      { method: "POST", body: JSON.stringify(validacion.data) },
      false
    );
    setCargando(false);

    if (!res.ok || !res.datos) {
      if (res.estado === 503) {
        setMensajeError(
          "el servicio externo de correo mfa no responde en este momento. intente nuevamente en unos minutos"
        );
      } else {
        setMensajeError(res.error || "no fue posible iniciar sesion");
      }
      return;
    }

    if (res.datos.requiere_mfa) {
      setUsuarioPendiente(validacion.data.usuario);
      setPasoMfa(true);
      setMensajeInfo(res.datos.detalle || "ingrese el codigo de 6 digitos enviado a su correo");
      return;
    }

    if (res.datos.access && res.datos.refresh && res.datos.rol && res.datos.usuario) {
      guardarSesion({
        access: res.datos.access,
        refresh: res.datos.refresh,
        rol: res.datos.rol,
        usuario: res.datos.usuario,
      });
      enrutador.push("/");
    }
  }

  async function manejarVerificarMfa(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setMensajeError("");
    const datos = new FormData(evento.currentTarget);
    const codigo = String(datos.get("codigo") || "");

    const validacion = esquemaCodigoMfa.safeParse({ codigo });
    if (!validacion.success) {
      setMensajeError(validacion.error.issues[0]?.message || "codigo invalido");
      return;
    }

    setCargando(true);
    const res = await peticionApi<SesionUsuario>(
      "/usuarios/verificar-mfa/",
      {
        method: "POST",
        body: JSON.stringify({ usuario: usuarioPendiente, codigo: validacion.data.codigo }),
      },
      false
    );
    setCargando(false);

    if (!res.ok || !res.datos?.access) {
      setMensajeError(res.error || "codigo mfa incorrecto o expirado");
      return;
    }

    guardarSesion(res.datos);
    enrutador.push("/");
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <section className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
        <div className="border-b border-slate-100 pb-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-600">
            MSC Chile · Vantaris
          </span>
          <h1 className="text-xl font-bold text-[#0F2A4A] mt-1">
            {pasoMfa ? "Verificacion de Segundo Factor" : "Ingreso a Plataforma MSC-03"}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {pasoMfa
              ? "Los roles aprobadores requieren confirmar el codigo enviado por correo"
              : "Plataforma centralizada de condiciones comerciales especiales"}
          </p>
        </div>

        {mensajeError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{mensajeError}</span>
          </div>
        )}

        {mensajeInfo && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-xs">
            <MailCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{mensajeInfo}</span>
          </div>
        )}

        {!pasoMfa ? (
          <form onSubmit={manejarIngreso} className="space-y-4">
            <div>
              <label htmlFor="usuario" className="block text-xs font-semibold text-slate-700 mb-1">
                Usuario corporativo
              </label>
              <input
                id="usuario"
                name="usuario"
                type="text"
                autoComplete="username"
                placeholder="ej. asistente1 o supervisor1"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
              />
            </div>

            <div>
              <label htmlFor="clave" className="block text-xs font-semibold text-slate-700 mb-1">
                Clave
              </label>
              <input
                id="clave"
                name="clave"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
              />
            </div>

            <button
              type="submit"
              disabled={cargando}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0F2A4A] hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-60 transition-colors duration-150"
            >
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              <span>{cargando ? "Validando..." : "Ingresar"}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={manejarVerificarMfa} className="space-y-4">
            <div>
              <label htmlFor="codigo" className="block text-xs font-semibold text-slate-700 mb-1">
                Codigo OTP (6 digitos)
              </label>
              <input
                id="codigo"
                name="codigo"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                className="w-full px-3 py-2 text-sm tracking-widest text-center font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setPasoMfa(false);
                  setMensajeError("");
                  setMensajeInfo("");
                }}
                className="flex-1 py-2 px-3 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                Volver
              </button>
              <button
                type="submit"
                disabled={cargando}
                className="flex-1 py-2 px-4 rounded-lg bg-[#0F2A4A] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-60"
              >
                {cargando ? "Verificando..." : "Confirmar codigo"}
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
