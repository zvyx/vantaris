"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckSquare,
  FilePlus2,
  KeyRound,
  MailCheck,
  ShieldCheck,
} from "lucide-react";
import { guardarSesion, peticionApi, SesionUsuario } from "@/servicios/clienteApi";
import { esquemaCodigoMfa, esquemaIngreso } from "@/servicios/esquemas";

type RolAcceso = SesionUsuario["rol"];

interface RespuestaIngreso extends Partial<SesionUsuario> {
  requiere_mfa?: boolean;
  detalle?: string;
}

interface PropiedadesAcceso {
  alIniciarSesion?: () => void;
}

const OPCIONES_ROL: {
  rol: RolAcceso;
  titulo: string;
  descripcion: string;
  ejemploUsuario: string;
  requiereCodigo: boolean;
  icono: typeof FilePlus2;
}[] = [
  {
    rol: "ASISTENTE",
    titulo: "Asistente Comercial",
    descripcion: "Ingreso de condiciones especiales, consulta de cartera y simulador de tarifas.",
    ejemploUsuario: "usuario de asistente",
    requiereCodigo: false,
    icono: FilePlus2,
  },
  {
    rol: "SUPERVISOR",
    titulo: "Supervisor Comercial",
    descripcion: "Revision, aprobacion, rechazo y revocacion de condiciones vigentes.",
    ejemploUsuario: "usuario de supervisor",
    requiereCodigo: true,
    icono: CheckSquare,
  },
  {
    rol: "ADMINISTRADOR",
    titulo: "Administrador TI",
    descripcion: "Gestion de cuentas de usuario, perfiles y llaves para facturacion.",
    ejemploUsuario: "usuario de administrador",
    requiereCodigo: true,
    icono: ShieldCheck,
  },
];

const ETIQUETA_ROL: Record<RolAcceso, string> = {
  ASISTENTE: "Asistente Comercial",
  SUPERVISOR: "Supervisor Comercial",
  ADMINISTRADOR: "Administrador TI",
};

export function AccesoSistema({ alIniciarSesion }: PropiedadesAcceso) {
  const enrutador = useRouter();
  const [rolSeleccionado, setRolSeleccionado] = useState<RolAcceso | null>(null);
  const [pasoMfa, setPasoMfa] = useState(false);
  const [usuarioPendiente, setUsuarioPendiente] = useState("");
  const [mensajeError, setMensajeError] = useState("");
  const [mensajeInfo, setMensajeInfo] = useState("");
  const [cargando, setCargando] = useState(false);

  const opcionActual = OPCIONES_ROL.find((op) => op.rol === rolSeleccionado) || null;

  function finalizarAcceso(sesion: SesionUsuario) {
    guardarSesion(sesion);
    if (alIniciarSesion) {
      alIniciarSesion();
    } else {
      enrutador.push("/");
    }
  }

  async function manejarIngreso(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!rolSeleccionado) return;

    setMensajeError("");
    setMensajeInfo("");

    const datos = new FormData(evento.currentTarget);
    const carga = {
      usuario: String(datos.get("usuario") || ""),
      clave: String(datos.get("clave") || ""),
    };

    const validacion = esquemaIngreso.safeParse(carga);
    if (!validacion.success) {
      setMensajeError(validacion.error.issues[0]?.message || "revise los datos ingresados");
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
          "el servicio de envio de codigos por correo no esta disponible en este momento. intente mas tarde"
        );
      } else {
        setMensajeError(res.error || "no fue posible iniciar sesion");
      }
      return;
    }

    if (res.datos.requiere_mfa) {
      if (rolSeleccionado === "ASISTENTE") {
        setMensajeError(
          "la cuenta ingresada requiere codigo de verificacion y no corresponde al perfil asistente comercial"
        );
        return;
      }
      setUsuarioPendiente(validacion.data.usuario);
      setPasoMfa(true);
      setMensajeInfo(res.datos.detalle || "ingrese el codigo de 6 digitos enviado a su correo");
      return;
    }

    if (res.datos.access && res.datos.refresh && res.datos.rol && res.datos.usuario) {
      if (res.datos.rol !== rolSeleccionado) {
        setMensajeError(
          `la cuenta ingresada corresponde al perfil ${ETIQUETA_ROL[res.datos.rol]}, no a ${ETIQUETA_ROL[rolSeleccionado]}`
        );
        return;
      }
      finalizarAcceso({
        access: res.datos.access,
        refresh: res.datos.refresh,
        rol: res.datos.rol,
        usuario: res.datos.usuario,
      });
    }
  }

  async function manejarVerificarMfa(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!rolSeleccionado) return;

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
      setMensajeError(res.error || "codigo de verificacion incorrecto o expirado");
      return;
    }

    if (res.datos.rol !== rolSeleccionado) {
      setPasoMfa(false);
      setMensajeInfo("");
      setMensajeError(
        `la cuenta ingresada corresponde al perfil ${ETIQUETA_ROL[res.datos.rol]}. seleccione ese perfil para ingresar`
      );
      return;
    }

    finalizarAcceso(res.datos);
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <section className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-600">
            MSC Chile · Condiciones Comerciales Especiales
          </span>
          <h1 className="text-xl font-bold text-[#0F2A4A] mt-1">
            {!rolSeleccionado
              ? "Seleccione su tipo de usuario"
              : pasoMfa
              ? "Codigo de Verificacion por Correo"
              : `Ingreso · ${opcionActual?.titulo}`}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {!rolSeleccionado
              ? "Elija el perfil con el que desea ingresar a la plataforma"
              : pasoMfa
              ? "Ingrese el codigo temporal de 6 digitos enviado a su correo corporativo (vigencia 5 minutos)"
              : opcionActual?.descripcion}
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

        {!rolSeleccionado ? (
          <div className="grid grid-cols-1 gap-3">
            {OPCIONES_ROL.map((opcion) => {
              const Icono = opcion.icono;
              return (
                <button
                  key={opcion.rol}
                  type="button"
                  onClick={() => {
                    setRolSeleccionado(opcion.rol);
                    setMensajeError("");
                    setMensajeInfo("");
                    setPasoMfa(false);
                  }}
                  className="w-full text-left p-4 rounded-xl border border-slate-200 hover:border-[#0F2A4A] hover:bg-slate-50 transition-all duration-150 flex items-start gap-3.5 group"
                >
                  <span className="p-2.5 rounded-lg bg-[#0F2A4A]/5 text-[#0F2A4A] group-hover:bg-[#0F2A4A] group-hover:text-white transition-colors duration-150 shrink-0">
                    <Icono className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#0F2A4A]">{opcion.titulo}</span>
                      {opcion.requiereCodigo && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                          Con codigo al correo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{opcion.descripcion}</p>
                  </div>
                </button>
              );
            })}
          </div>
        ) : !pasoMfa ? (
          <form onSubmit={manejarIngreso} className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setRolSeleccionado(null);
                setMensajeError("");
                setMensajeInfo("");
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0F2A4A]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cambiar tipo de usuario</span>
            </button>

            <div>
              <label htmlFor="usuario" className="block text-xs font-semibold text-slate-700 mb-1">
                Usuario corporativo
              </label>
              <input
                id="usuario"
                name="usuario"
                type="text"
                autoComplete="username"
                placeholder={opcionActual?.ejemploUsuario || "usuario"}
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
                Codigo de verificacion (6 digitos)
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
                  setMensajeInfo("");
                  setMensajeError("");
                }}
                className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Volver
              </button>
              <button
                type="submit"
                disabled={cargando}
                className="flex-1 py-2.5 px-4 rounded-lg bg-[#0F2A4A] hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-60"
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
