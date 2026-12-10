"use client";

import { FormEvent, useEffect, useState } from "react";
import { Users, Key, AlertCircle, CheckCircle2, ShieldAlert, UserX, Upload, Download } from "lucide-react";
import { MarcoAplicacion } from "@/componentes/MarcoAplicacion";
import { PanelAuditoriaLogs } from "@/componentes/PanelAuditoriaLogs";
import { PanelInventarioAdmin } from "@/componentes/PanelInventarioAdmin";
import { obtenerSesion, peticionApi, SesionUsuario, subirArchivoApi } from "@/servicios/clienteApi";

interface UsuarioPerfil {
  id: string;
  usuario: string;
  correo: string;
  rol: string;
  cartera_asignada: string;
  activo_logico: boolean;
}

interface LlaveApi {
  id: string;
  nombre: string;
  prefijo: string;
  activa: boolean;
  expira_en: string;
  llave_plana?: string;
}

interface ResumenImportacionCsv {
  clientes_creados: number;
  clientes_actualizados: number;
  contratos_creados: number;
  contratos_actualizados: number;
  errores: { fila: number; error: string }[];
}

export default function PaginaAdministracion() {
  const [usuarios, setUsuarios] = useState<UsuarioPerfil[]>([]);
  const [llaves, setLlaves] = useState<LlaveApi[]>([]);
  const [llaveNueva, setLlaveNueva] = useState("");
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [usuarioActual, setUsuarioActual] = useState("");
  const [rolUsuario, setRolUsuario] = useState<SesionUsuario["rol"] | null>(null);
  const [verificado, setVerificado] = useState(false);
  const [procesandoUsuarioId, setProcesandoUsuarioId] = useState<string | null>(null);
  const [usuarioConfirmarBaja, setUsuarioConfirmarBaja] = useState<UsuarioPerfil | null>(null);
  const [archivoCsv, setArchivoCsv] = useState<File | null>(null);
  const [importandoCsv, setImportandoCsv] = useState(false);
  const [resumenCsv, setResumenCsv] = useState<ResumenImportacionCsv | null>(null);
  const [versionInventario, setVersionInventario] = useState(0);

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
    const sesion = obtenerSesion();
    setUsuarioActual(sesion?.usuario || "");
    setRolUsuario(sesion?.rol || null);
    setVerificado(true);
    if (sesion?.rol === "ADMINISTRADOR") {
      cargarDatos();
    }
  }, []);

  // actualiza el rol rbac de un perfil existente mediante patch
  async function cambiarRolUsuario(perfil: UsuarioPerfil, nuevoRol: string) {
    if (nuevoRol === perfil.rol) return;
    setError("");
    setExito("");
    setProcesandoUsuarioId(perfil.id);
    const res = await peticionApi<UsuarioPerfil>(`/usuarios/${perfil.id}/`, {
      method: "PATCH",
      body: JSON.stringify({ rol: nuevoRol }),
    });
    setProcesandoUsuarioId(null);

    if (!res.ok) {
      setError(res.error || "no fue posible actualizar el rol del usuario");
      return;
    }
    setExito(`Rol de ${perfil.usuario} actualizado a ${nuevoRol}.`);
    cargarDatos();
  }

  // desactiva logicamente la cuenta y su perfil rbac mediante patch
  async function confirmarDesactivacion() {
    if (!usuarioConfirmarBaja) return;
    setError("");
    setExito("");
    setProcesandoUsuarioId(usuarioConfirmarBaja.id);
    const res = await peticionApi<UsuarioPerfil>(`/usuarios/${usuarioConfirmarBaja.id}/`, {
      method: "PATCH",
      body: JSON.stringify({ activo_logico: false }),
    });
    setProcesandoUsuarioId(null);

    if (!res.ok) {
      setError(res.error || "no fue posible desactivar el usuario");
      return;
    }
    setExito(`Usuario ${usuarioConfirmarBaja.usuario} desactivado correctamente.`);
    setUsuarioConfirmarBaja(null);
    cargarDatos();
  }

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

  function descargarPlantillaCsv() {
    const plantilla =
      "codigo_sap;nombre_holding;razon_social;rut;estado_cliente;numero_contrato;fecha_inicio;fecha_termino;estado_contrato\n" +
      "0004100001;Empresas CMPC;CMPC Celulosa S.A.;90222000-4;ACTIVO;CTR-CMPC-01;2026-01-01;2026-12-31;VIGENTE\n";
    const blob = new Blob([plantilla], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "plantilla_clientes_contratos_sap.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function manejarImportacionCsv(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!archivoCsv) {
      setError("seleccione un archivo csv antes de importar");
      return;
    }
    setError("");
    setExito("");
    setResumenCsv(null);
    const formData = new FormData();
    formData.append("archivo", archivoCsv);
    setImportandoCsv(true);
    const res = await subirArchivoApi<ResumenImportacionCsv>("/clientes/importar-csv/", formData);
    setImportandoCsv(false);
    if (!res.ok || !res.datos) {
      setError(res.error || "no fue posible importar el archivo csv");
      return;
    }
    setResumenCsv(res.datos);
    setArchivoCsv(null);
    setVersionInventario((v) => v + 1);
    evento.currentTarget.reset();
    setExito(
      `Importacion completada: ${res.datos.clientes_creados} clientes creados, ${res.datos.clientes_actualizados} actualizados, ${res.datos.contratos_creados} contratos creados.`
    );
  }

  return (
    <MarcoAplicacion
      titulo="Administracion de Cuentas y Credenciales"
      subtitulo="Gestion de usuarios, perfiles de acceso y rotacion de llaves para facturacion"
    >
      {verificado && rolUsuario !== "ADMINISTRADOR" ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 mx-auto text-amber-600" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[#0F2A4A]">Acceso exclusivo del Administrador TI</h2>
          <p className="text-xs text-slate-600">
            Solo el perfil Administrador TI puede crear cuentas, modificar perfiles o rotar llaves API.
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
            <h2 className="text-sm font-bold text-[#0F2A4A]">Cuentas de Usuario y Perfiles</h2>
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
              minLength={8}
              placeholder="Clave inicial (min. 8 caracteres)"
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

          {usuarioConfirmarBaja && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 space-y-2 text-xs">
              <p className="font-semibold text-red-900">
                Confirmar desactivacion de la cuenta <strong>{usuarioConfirmarBaja.usuario}</strong> (
                {usuarioConfirmarBaja.rol})?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUsuarioConfirmarBaja(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={procesandoUsuarioId === usuarioConfirmarBaja.id}
                  onClick={confirmarDesactivacion}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-60"
                >
                  {procesandoUsuarioId === usuarioConfirmarBaja.id
                    ? "Desactivando..."
                    : "Confirmar desactivacion"}
                </button>
              </div>
            </div>
          )}

          <ul className="divide-y divide-slate-100 text-xs pt-2">
            {usuarios.map((u) => {
              const esSesionPropia = u.usuario === usuarioActual;
              const ocupado = procesandoUsuarioId === u.id;
              return (
                <li
                  key={u.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <strong className="text-[#0F2A4A]">{u.usuario}</strong>
                      {esSesionPropia && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-semibold">
                          Tu sesion
                        </span>
                      )}
                    </div>
                    <span className="text-slate-500 block sm:inline sm:ml-2">{u.correo}</span>
                    {u.cartera_asignada && (
                      <span className="text-slate-400 block sm:inline sm:ml-2 font-mono">
                        SAP {u.cartera_asignada}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Rol de ${u.usuario}`}
                      value={u.rol}
                      disabled={ocupado}
                      onChange={(e) => cambiarRolUsuario(u, e.target.value)}
                      className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-[#0F2A4A] disabled:opacity-60"
                    >
                      <option value="ASISTENTE">ASISTENTE</option>
                      <option value="SUPERVISOR">SUPERVISOR</option>
                      <option value="ADMINISTRADOR">ADMINISTRADOR</option>
                    </select>
                    <button
                      type="button"
                      disabled={ocupado || esSesionPropia}
                      title={
                        esSesionPropia
                          ? "No puede desactivar su propia sesion"
                          : `Desactivar a ${u.usuario}`
                      }
                      onClick={() => {
                        setError("");
                        setExito("");
                        setUsuarioConfirmarBaja(u);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold disabled:opacity-40 transition-colors duration-150"
                    >
                      <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Desactivar</span>
                    </button>
                  </div>
                </li>
              );
            })}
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

      {/* importacion masiva de maestros sap */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#0F2A4A]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#0F2A4A]">
              Importacion Masiva SAP (Clientes y Contratos CSV)
            </h2>
          </div>
          <button
            type="button"
            onClick={descargarPlantillaCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Descargar plantilla CSV</span>
          </button>
        </div>

        <p className="text-xs text-slate-600">
          Suba un archivo CSV exportado desde SAP (separado por coma o punto y coma) con columnas{" "}
          <code className="font-mono bg-slate-100 px-1 rounded">
            codigo_sap, nombre_holding, razon_social, rut, estado_cliente, numero_contrato,
            fecha_inicio, fecha_termino, estado_contrato
          </code>
          .
        </p>

        <form onSubmit={manejarImportacionCsv} className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setArchivoCsv(e.target.files?.[0] || null)}
            className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-[#0F2A4A] hover:file:bg-slate-200"
          />
          <button
            type="submit"
            disabled={importandoCsv || !archivoCsv}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F2A4A] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50 transition-colors duration-150"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{importandoCsv ? "Importando..." : "Importar CSV SAP"}</span>
          </button>
        </form>

        {resumenCsv && (
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <span className="text-slate-500 block">Clientes nuevos</span>
                <strong className="text-emerald-700 text-sm">{resumenCsv.clientes_creados}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Clientes actualizados</span>
                <strong className="text-[#0F2A4A] text-sm">{resumenCsv.clientes_actualizados}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Contratos nuevos</span>
                <strong className="text-emerald-700 text-sm">{resumenCsv.contratos_creados}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Contratos actualizados</span>
                <strong className="text-[#0F2A4A] text-sm">{resumenCsv.contratos_actualizados}</strong>
              </div>
            </div>
            {resumenCsv.errores.length > 0 && (
              <div className="pt-2 border-t border-slate-200 text-red-700">
                <strong>Filas observadas ({resumenCsv.errores.length}):</strong>
                <ul className="list-disc ml-5 mt-1 space-y-0.5">
                  {resumenCsv.errores.slice(0, 10).map((err, idx) => (
                    <li key={idx}>
                      Fila {err.fila}: {err.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      <PanelInventarioAdmin version={versionInventario} />

      <PanelAuditoriaLogs
        permitirExportarCsv={true}
        tituloHistorial="Auditoria Global de Condiciones (Solo Lectura)"
        tituloConsumos="Logs de Consumo de Facturacion (Solo Lectura)"
      />
        </>
      )}
    </MarcoAplicacion>
  );
}
