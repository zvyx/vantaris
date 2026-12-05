"use client";

import { FormEvent, useEffect, useState } from "react";
import { Users, Key, AlertCircle, CheckCircle2 } from "lucide-react";
import { MarcoAplicacion } from "@/componentes/MarcoAplicacion";
import { peticionApi } from "@/servicios/clienteApi";

interface UsuarioPerfil {
  id: string;
  usuario: string;
  correo: string;
  rol: string;
  cartera_asignada: string;
}

interface LlaveApi {
  id: string;
  nombre: string;
  prefijo: string;
  activa: boolean;
  expira_en: string;
  llave_plana?: string;
}

export default function PaginaAdministracion() {
  const [usuarios, setUsuarios] = useState<UsuarioPerfil[]>([]);
  const [llaves, setLlaves] = useState<LlaveApi[]>([]);
  const [llaveNueva, setLlaveNueva] = useState("");
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");

  async function cargarDatos() {
    setError("");
    const [resUsr, resLlaves] = await Promise.all([
      peticionApi<UsuarioPerfil[]>("/usuarios/"),
      peticionApi<LlaveApi[]>("/usuarios/llaves-api/"),
    ]);

    if (!resUsr.ok) {
      setError(resUsr.error || "acceso restringido al administrador ti");
      return;
    }
    setUsuarios(resUsr.datos || []);
    if (resLlaves.ok && resLlaves.datos) setLlaves(resLlaves.datos);
  }

  useEffect(() => {
    cargarDatos();
  }, []);

  async function crearUsuario(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError("");
    setExito("");
    const form = new FormData(evento.currentTarget);
    const res = await peticionApi("/usuarios/", {
      method: "POST",
      body: JSON.stringify({
        usuario: String(form.get("usuario") || ""),
        correo: String(form.get("correo") || ""),
        clave: String(form.get("clave") || ""),
        rol: String(form.get("rol") || "ASISTENTE"),
        cartera_asignada: String(form.get("cartera_asignada") || ""),
      }),
    });

    if (!res.ok) {
      setError(res.error || "no fue posible crear el usuario");
      return;
    }
    setExito("Usuario creado y rol asignado correctamente.");
    evento.currentTarget.reset();
    cargarDatos();
  }

  async function rotarLlaveFacturacion() {
    setError("");
    setLlaveNueva("");
    const res = await peticionApi<LlaveApi>("/usuarios/llaves-api/", {
      method: "POST",
      body: JSON.stringify({ nombre: "Facturacion Core MSC" }),
    });
    if (!res.ok || !res.datos) {
      setError(res.error || "no fue posible rotar la llave api");
      return;
    }
    setLlaveNueva(res.datos.llave_plana || "");
    cargarDatos();
  }

  return (
    <MarcoAplicacion
      titulo="Administracion de Roles y Llaves API"
      subtitulo="Gestion RBAC exclusiva del Administrador TI y rotacion de credenciales de Facturacion"
    >
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {exito && (
        <div className="flex items-start gap-2.5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{exito}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* gestion de usuarios */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Users className="w-4 h-4 text-[#0F2A4A]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#0F2A4A]">Usuarios y Roles RBAC</h2>
          </div>

          <form onSubmit={crearUsuario} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              name="usuario"
              type="text"
              required
              placeholder="Usuario"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              name="correo"
              type="email"
              required
              placeholder="correo@msc.cl"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              name="clave"
              type="password"
              required
              defaultValue="Password1."
              placeholder="Clave (por defecto Password1.)"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <select name="rol" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
              <option value="ASISTENTE">ASISTENTE</option>
              <option value="SUPERVISOR">SUPERVISOR</option>
              <option value="ADMINISTRADOR">ADMINISTRADOR</option>
            </select>
            <input
              name="cartera_asignada"
              type="text"
              maxLength={10}
              placeholder="SAP cartera (opcional)"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="py-2 px-4 rounded-lg bg-[#0F2A4A] hover:bg-slate-800 text-white text-xs font-semibold"
            >
              Crear usuario
            </button>
          </form>

          <ul className="divide-y divide-slate-100 text-xs pt-2">
            {usuarios.map((u) => (
              <li key={u.id} className="py-2 flex items-center justify-between">
                <div>
                  <strong className="text-[#0F2A4A]">{u.usuario}</strong>
                  <span className="text-slate-500 ml-2">{u.correo}</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                  {u.rol}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* llaves api facturacion */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Key className="w-4 h-4 text-[#0F2A4A]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#0F2A4A]">Llaves API Facturacion (90 dias)</h2>
            </div>
            <button
              type="button"
              onClick={rotarLlaveFacturacion}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
            >
              Rotar llave API
            </button>
          </div>

          {llaveNueva && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs space-y-1">
              <p className="font-bold text-amber-900">
                Copie esta llave ahora (no se volvera a mostrar):
              </p>
              <code className="block font-mono bg-white p-2 rounded border border-amber-200 break-all">
                {llaveNueva}
              </code>
            </div>
          )}

          <ul className="divide-y divide-slate-100 text-xs">
            {llaves.map((k) => (
              <li key={k.id} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-mono font-semibold text-[#0F2A4A]">{k.prefijo}...</span>
                  <span className="text-slate-500 ml-2">{k.nombre}</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded font-semibold ${
                    k.activa ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {k.activa ? "ACTIVA" : "ROTADA"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </MarcoAplicacion>
  );
}
