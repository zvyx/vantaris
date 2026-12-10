"use client";

import { FormEvent, useEffect, useState } from "react";
import { AlertCircle, Ban, CheckCircle2, Inbox, PlusCircle, RotateCcw, Search, ShieldAlert } from "lucide-react";
import { MarcoAplicacion } from "@/componentes/MarcoAplicacion";
import { obtenerSesion, peticionApi, SesionUsuario } from "@/servicios/clienteApi";
import { esquemaCondicion } from "@/servicios/esquemas";

interface ClienteItem {
  codigo_sap: string;
  nombre_holding: string;
  razon_social: string;
  estado: string;
}

interface ContratoItem {
  id: string;
  numero_contrato: string;
  cliente: string;
  estado: string;
}

interface ServicioItem {
  codigo_servicio: string;
  nombre: string;
  familia: string;
  tarifa_base_usd: string;
}

interface SupervisorItem {
  id: number;
  usuario: string;
}

interface ReglaItem {
  id: string;
  contrato: string;
  cliente: string;
  servicio: string | null;
  familia_servicio: string;
  modalidad: string;
  valor_descuento: string | null;
  cuota_limite: number | null;
  cuota_consumida: number;
  vigencia_desde: string;
  vigencia_termino: string;
  supervisor_asignado?: number | null;
  supervisor_asignado_nombre?: string | null;
  estado: string;
  observacion_rechazo: string;
}

export default function PaginaCondiciones() {
  const [reglas, setReglas] = useState<ReglaItem[]>([]);
  const [clientes, setClientes] = useState<ClienteItem[]>([]);
  const [contratos, setContratos] = useState<ContratoItem[]>([]);
  const [servicios, setServicios] = useState<ServicioItem[]>([]);
  const [supervisores, setSupervisores] = useState<SupervisorItem[]>([]);
  const [filtroServicio, setFiltroServicio] = useState("");
  const [filtroSap, setFiltroSap] = useState("");
  const [sapSeleccionado, setSapSeleccionado] = useState("");
  const [contratoSeleccionado, setContratoSeleccionado] = useState("");
  const [supervisorSeleccionado, setSupervisorSeleccionado] = useState("");
  const [servicioSeleccionado, setServicioSeleccionado] = useState("");
  const [familiaSeleccionada, setFamiliaSeleccionada] = useState("");
  const [modalidad, setModalidad] = useState<"FREE_100" | "CUOTA_CANTIDAD" | "DESCUENTO_PCT">("FREE_100");
  const [valorDescuento, setValorDescuento] = useState("");
  const [cuotaLimite, setCuotaLimite] = useState("");
  const [vigenciaDesde, setVigenciaDesde] = useState("");
  const [vigenciaTermino, setVigenciaTermino] = useState("");
  const [reglaReenviar, setReglaReenviar] = useState<ReglaItem | null>(null);
  const [errorForm, setErrorForm] = useState("");
  const [errorCarga, setErrorCarga] = useState("");
  const [exito, setExito] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [rolUsuario, setRolUsuario] = useState<SesionUsuario["rol"] | null>(null);
  const [verificado, setVerificado] = useState(false);
  const [reglaRevocar, setReglaRevocar] = useState<ReglaItem | null>(null);
  const [motivoRevocacion, setMotivoRevocacion] = useState("");
  const [procesandoRevocacion, setProcesandoRevocacion] = useState(false);
  const [errorTabla, setErrorTabla] = useState("");
  const [exitoTabla, setExitoTabla] = useState("");

  const esAsistente = rolUsuario === "ASISTENTE";
  const esSupervisor = rolUsuario === "SUPERVISOR";
  const esAdministrador = rolUsuario === "ADMINISTRADOR";

  async function cargarTodo() {
    setErrorCarga("");
    const [resReglas, resClientes, resContratos, resServicios, resSupervisores] = await Promise.all([
      peticionApi<ReglaItem[]>("/reglas/"),
      peticionApi<ClienteItem[]>("/clientes/"),
      peticionApi<ContratoItem[]>("/contratos/"),
      peticionApi<{ results: ServicioItem[] }>("/servicios/?limite=400"),
      peticionApi<SupervisorItem[]>("/usuarios/supervisores/"),
    ]);

    if (!resReglas.ok) {
      setErrorCarga(resReglas.error || "no se pudieron cargar las condiciones comerciales");
      return;
    }

    setReglas(resReglas.datos || []);
    if (resClientes.ok && resClientes.datos) setClientes(resClientes.datos);
    if (resContratos.ok && resContratos.datos) setContratos(resContratos.datos);
    if (resServicios.ok && resServicios.datos?.results) setServicios(resServicios.datos.results);
    if (resSupervisores.ok && resSupervisores.datos) setSupervisores(resSupervisores.datos);
  }

  useEffect(() => {
    const sesion = obtenerSesion();
    setRolUsuario(sesion?.rol || null);
    setVerificado(true);
    if (sesion && sesion.rol !== "ADMINISTRADOR") {
      cargarTodo();
    }
  }, []);

  // ejecuta baja logica de una regla aprobada mediante delete en el backend
  async function confirmarRevocacion() {
    if (!reglaRevocar) return;
    setErrorTabla("");
    setExitoTabla("");
    setProcesandoRevocacion(true);
    const res = await peticionApi<ReglaItem>(`/reglas/${reglaRevocar.id}/`, {
      method: "DELETE",
      body: JSON.stringify({ motivo: motivoRevocacion.trim() }),
    });
    setProcesandoRevocacion(false);

    if (!res.ok) {
      setErrorTabla(res.error || "no fue posible revocar la condicion comercial");
      return;
    }

    setExitoTabla(`Condicion del cliente SAP ${reglaRevocar.cliente} revocada y registrada en el historial.`);
    setReglaRevocar(null);
    setMotivoRevocacion("");
    cargarTodo();
  }

  const clienteEncontrado = clientes.find((c) => c.codigo_sap === sapSeleccionado.trim());
  const contratosDelCliente = contratos.filter((c) => c.cliente === sapSeleccionado.trim());
  const serviciosFiltrados = filtroServicio.trim()
    ? servicios.filter((s) => {
        const texto = filtroServicio.trim().toLowerCase();
        return (
          s.codigo_servicio.toLowerCase().includes(texto) ||
          s.nombre.toLowerCase().includes(texto)
        );
      })
    : servicios;

  function limpiarFormulario() {
    setSapSeleccionado("");
    setContratoSeleccionado("");
    setSupervisorSeleccionado("");
    setServicioSeleccionado("");
    setFamiliaSeleccionada("");
    setFiltroServicio("");
    setModalidad("FREE_100");
    setValorDescuento("");
    setCuotaLimite("");
    setVigenciaDesde("");
    setVigenciaTermino("");
    setReglaReenviar(null);
  }

  function precargarDesdeRechazada(regla: ReglaItem) {
    setErrorForm("");
    setExito("");
    setSapSeleccionado(regla.cliente);
    setContratoSeleccionado(regla.contrato || "");
    setSupervisorSeleccionado(regla.supervisor_asignado ? String(regla.supervisor_asignado) : "");
    setServicioSeleccionado(regla.servicio || "");
    setFamiliaSeleccionada(regla.familia_servicio || "");
    setFiltroServicio("");
    setModalidad(regla.modalidad as "FREE_100" | "CUOTA_CANTIDAD" | "DESCUENTO_PCT");
    setValorDescuento(regla.valor_descuento ? String(Number(regla.valor_descuento)) : "");
    setCuotaLimite(regla.cuota_limite ? String(regla.cuota_limite) : "");
    setVigenciaDesde(regla.vigencia_desde);
    setVigenciaTermino(regla.vigencia_termino);
    setReglaReenviar(regla);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function manejarCrearBorrador(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrorForm("");
    setExito("");

    const datosCrudos = {
      cliente: sapSeleccionado,
      contrato: contratoSeleccionado,
      supervisor_asignado: supervisorSeleccionado,
      servicio: servicioSeleccionado,
      familia_servicio: familiaSeleccionada,
      modalidad,
      valor_descuento: valorDescuento,
      cuota_limite: cuotaLimite,
      vigencia_desde: vigenciaDesde,
      vigencia_termino: vigenciaTermino,
    };

    const validacion = esquemaCondicion.safeParse(datosCrudos);
    if (!validacion.success) {
      setErrorForm(validacion.error.issues[0]?.message || "revise los datos ingresados");
      return;
    }

    // valida estado del cliente antes de enviar
    if (sapSeleccionado && !clienteEncontrado) {
      setErrorForm("el codigo sap ingresado no existe en el maestro de clientes");
      return;
    }
    if (clienteEncontrado && clienteEncontrado.estado === "INACTIVO") {
      setErrorForm("el cliente sap esta inactivo o suspendido comercialmente");
      return;
    }

    const payload: Record<string, unknown> = {
      cliente: validacion.data.cliente,
      contrato: validacion.data.contrato,
      supervisor_asignado: Number(validacion.data.supervisor_asignado),
      servicio: validacion.data.servicio || null,
      familia_servicio: validacion.data.familia_servicio || "",
      modalidad: validacion.data.modalidad,
      vigencia_desde: validacion.data.vigencia_desde,
      vigencia_termino: validacion.data.vigencia_termino,
    };

    if (validacion.data.modalidad === "DESCUENTO_PCT") {
      payload.valor_descuento = validacion.data.valor_descuento;
    } else if (validacion.data.modalidad === "CUOTA_CANTIDAD") {
      payload.cuota_limite = Number(validacion.data.cuota_limite);
    }

    setGuardando(true);
    const res = await peticionApi<ReglaItem>("/reglas/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setGuardando(false);

    if (!res.ok) {
      setErrorForm(res.error || "no se pudo enviar la condicion a revision");
      return;
    }

    setExito(`Condicion comercial para SAP ${validacion.data.cliente} enviada a revision del Supervisor.`);
    limpiarFormulario();
    cargarTodo();
  }

  const reglasFiltradas = filtroSap
    ? reglas.filter((r) => r.cliente.includes(filtroSap.trim()))
    : reglas;

  return (
    <MarcoAplicacion
      titulo="Condiciones Comerciales Especiales"
      subtitulo={
        esSupervisor
          ? "Consulta de condiciones por Codigo SAP y revocacion de condiciones aprobadas"
          : "Creacion de condiciones por Codigo SAP (10 digitos) y consulta de cartera"
      }
    >
      {verificado && esAdministrador ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 mx-auto text-amber-600" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[#0F2A4A]">Seccion comercial restringida</h2>
          <p className="text-xs text-slate-600">
            El perfil de Administrador TI gestiona cuentas y credenciales desde Administracion, sin
            crear ni aprobar condiciones comerciales.
          </p>
        </section>
      ) : (
        <>
          {errorCarga && (
            <div
              role="alert"
              className="flex items-center gap-2.5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
            >
              <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{errorCarga}</span>
            </div>
          )}

          {/* tarjeta 1: formulario de creacion visible solo para el asistente comercial */}
          {esAsistente && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <PlusCircle className="w-4 h-4 text-[#0F2A4A]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#0F2A4A]">Nueva Condicion Comercial</h2>
              </div>

        {errorForm && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorForm}</span>
          </div>
        )}

        {exito && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{exito}</span>
          </div>
        )}

        {reglaReenviar && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            <div>
              <strong className="block">Corrigiendo solicitud rechazada (SAP {reglaReenviar.cliente})</strong>
              <span>
                Motivo del rechazo: {reglaReenviar.observacion_rechazo || "Sin detalle"}. Ajuste los campos necesarios y envie nuevamente a revision.
              </span>
            </div>
            <button
              type="button"
              onClick={limpiarFormulario}
              className="self-start sm:self-center shrink-0 px-2.5 py-1 rounded-md border border-amber-300 bg-white hover:bg-amber-100 text-amber-900 font-semibold"
            >
              Cancelar correccion
            </button>
          </div>
        )}

        <form onSubmit={manejarCrearBorrador} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="cliente" className="block text-xs font-semibold text-slate-700 mb-1">
              Codigo SAP (10 digitos)
            </label>
            <input
              id="cliente"
              name="cliente"
              type="text"
              list="lista-clientes-sap"
              maxLength={10}
              value={sapSeleccionado}
              onChange={(e) => {
                setSapSeleccionado(e.target.value);
                setContratoSeleccionado("");
              }}
              placeholder="Buscar SAP o empresa..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
            />
            <datalist id="lista-clientes-sap">
              {clientes.map((c) => (
                <option key={c.codigo_sap} value={c.codigo_sap}>
                  {c.razon_social} · {c.nombre_holding} ({c.estado})
                </option>
              ))}
            </datalist>
            {sapSeleccionado.length === 10 && (
              <p className={`text-xs mt-1 ${clienteEncontrado ? "text-emerald-700" : "text-red-600"}`}>
                {clienteEncontrado
                  ? `${clienteEncontrado.razon_social} (${clienteEncontrado.estado})`
                  : "Codigo SAP no encontrado en el maestro"}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="contrato" className="block text-xs font-semibold text-slate-700 mb-1">
              Contrato Marco
            </label>
              <select
                id="contrato"
                name="contrato"
                value={contratoSeleccionado}
                onChange={(e) => setContratoSeleccionado(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
              >
                <option value="">Seleccione contrato...</option>
                {(contratosDelCliente.length > 0 ? contratosDelCliente : contratos).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.numero_contrato} ({c.cliente})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500 mt-1">
                {sapSeleccionado.trim().length === 10
                  ? `Contratos vigentes del cliente SAP (${contratosDelCliente.length} disponible/s)`
                  : "Ingrese un Codigo SAP de 10 digitos para filtrar sus contratos"}
              </p>
            </div>

          <div>
            <label htmlFor="modalidad" className="block text-xs font-semibold text-slate-700 mb-1">
              Modalidad de Regla
            </label>
            <select
              id="modalidad"
              name="modalidad"
              value={modalidad}
              onChange={(e) =>
                setModalidad(e.target.value as "FREE_100" | "CUOTA_CANTIDAD" | "DESCUENTO_PCT")
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
            >
              <option value="FREE_100">Exencion 100% Free</option>
              <option value="CUOTA_CANTIDAD">Free por Cuota (N eventos)</option>
              <option value="DESCUENTO_PCT">Descuento Porcentual (1% - 90%)</option>
            </select>
          </div>

          <div>
            <label htmlFor="supervisor_asignado" className="block text-xs font-semibold text-slate-700 mb-1">
              Supervisor Aprobador
            </label>
            <select
              id="supervisor_asignado"
              name="supervisor_asignado"
              value={supervisorSeleccionado}
              onChange={(e) => setSupervisorSeleccionado(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
            >
              <option value="">Seleccione supervisor...</option>
              {supervisores.map((sup) => (
                <option key={sup.id} value={String(sup.id)}>
                  {sup.usuario}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="servicio" className="block text-xs font-semibold text-slate-700 mb-1">
              Servicio Especifico (opcional · {serviciosFiltrados.length} disponibles)
            </label>
            <input
              type="text"
              value={filtroServicio}
              disabled={Boolean(familiaSeleccionada)}
              onChange={(e) => setFiltroServicio(e.target.value)}
              placeholder="Buscar servicio o codigo..."
              className="w-full px-3 py-1.5 mb-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2A4A] disabled:bg-slate-100 disabled:text-slate-400"
            />
            <select
              id="servicio"
              name="servicio"
              value={servicioSeleccionado}
              disabled={Boolean(familiaSeleccionada)}
              onChange={(e) => {
                const val = e.target.value;
                setServicioSeleccionado(val);
                if (val) setFamiliaSeleccionada("");
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2A4A] disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">Ninguno (usar familia o todos los servicios)</option>
              {serviciosFiltrados.map((s) => (
                <option key={s.codigo_servicio} value={s.codigo_servicio}>
                  {s.codigo_servicio} · {s.nombre} (US$ {s.tarifa_base_usd})
                </option>
              ))}
            </select>
            {familiaSeleccionada && (
              <p className="text-[11px] text-amber-700 mt-1">
                Bloqueado: ya selecciono una familia de servicios (son opciones excluyentes).
              </p>
            )}
          </div>

          <div>
            <label htmlFor="familia_servicio" className="block text-xs font-semibold text-slate-700 mb-1">
              Familia de Servicio (opcional)
            </label>
            <select
              id="familia_servicio"
              name="familia_servicio"
              value={familiaSeleccionada}
              disabled={Boolean(servicioSeleccionado)}
              onChange={(e) => {
                const val = e.target.value;
                setFamiliaSeleccionada(val);
                if (val) {
                  setServicioSeleccionado("");
                  setFiltroServicio("");
                }
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2A4A] disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">Ninguna (todos los servicios del cliente)</option>
              <option value="Familia 1">Familia 1</option>
              <option value="Familia 2">Familia 2</option>
              <option value="Familia 3">Familia 3</option>
              <option value="Familia 4">Familia 4</option>
              <option value="Familia 5">Familia 5</option>
            </select>
            {servicioSeleccionado && (
              <p className="text-[11px] text-amber-700 mt-1">
                Bloqueado: ya selecciono un servicio especifico (son opciones excluyentes).
              </p>
            )}
          </div>

          {modalidad === "DESCUENTO_PCT" && (
            <div>
              <label htmlFor="valor_descuento" className="block text-xs font-semibold text-slate-700 mb-1">
                Porcentaje (1 - 90%)
              </label>
              <input
                id="valor_descuento"
                name="valor_descuento"
                type="number"
                step="0.01"
                value={valorDescuento}
                onChange={(e) => setValorDescuento(e.target.value)}
                placeholder="30"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
              />
            </div>
          )}

          {modalidad === "CUOTA_CANTIDAD" && (
            <div>
              <label htmlFor="cuota_limite" className="block text-xs font-semibold text-slate-700 mb-1">
                Cantidad de eventos gratis
              </label>
              <input
                id="cuota_limite"
                name="cuota_limite"
                type="number"
                value={cuotaLimite}
                onChange={(e) => setCuotaLimite(e.target.value)}
                placeholder="5"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
              />
            </div>
          )}

          <div>
            <label htmlFor="vigencia_desde" className="block text-xs font-semibold text-slate-700 mb-1">
              Vigencia desde
            </label>
            <input
              id="vigencia_desde"
              name="vigencia_desde"
              type="date"
              value={vigenciaDesde}
              onChange={(e) => setVigenciaDesde(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
            />
          </div>

          <div>
            <label htmlFor="vigencia_termino" className="block text-xs font-semibold text-slate-700 mb-1">
              Vigencia termino
            </label>
            <input
              id="vigencia_termino"
              name="vigencia_termino"
              type="date"
              value={vigenciaTermino}
              onChange={(e) => setVigenciaTermino(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
            />
          </div>

          <div className="md:col-span-3 flex justify-end pt-2">
            <button
              type="submit"
              disabled={guardando}
              className="px-5 py-2.5 rounded-lg bg-[#0F2A4A] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-60 transition-colors duration-150"
            >
              {guardando ? "Enviando a revision..." : "Enviar a revision"}
            </button>
          </div>
        </form>
      </section>
          )}

      {/* tarjeta 2: listado de reglas con estado vacio */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-[#0F2A4A]">Condiciones Registradas</h2>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
            <input
              type="text"
              value={filtroSap}
              onChange={(e) => setFiltroSap(e.target.value)}
              placeholder="Filtrar por Codigo SAP..."
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]"
            />
          </div>
        </div>

        {errorTabla && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorTabla}</span>
          </div>
        )}

        {exitoTabla && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{exitoTabla}</span>
          </div>
        )}

        {reglaRevocar && (
          <div className="p-4 rounded-xl bg-red-50/70 border border-red-200 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-red-900">
                Confirmar baja logica de condicion aprobada (SAP {reglaRevocar.cliente})
              </p>
              <span className="text-xs text-red-700 font-mono">
                {reglaRevocar.servicio || reglaRevocar.familia_servicio || "Global cliente"}
              </span>
            </div>
              <input
                type="text"
                value={motivoRevocacion}
                onChange={(e) => setMotivoRevocacion(e.target.value)}
                placeholder="Motivo de revocacion (opcional)"
                className="w-full px-3 py-2 text-xs bg-white border border-red-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setReglaRevocar(null);
                    setMotivoRevocacion("");
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors duration-150"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={procesandoRevocacion}
                  onClick={confirmarRevocacion}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-60 transition-colors duration-150"
                >
                  {procesandoRevocacion ? "Revocando..." : "Confirmar revocacion"}
                </button>
              </div>
          </div>
        )}

        {reglasFiltradas.length === 0 ? (
          <div className="py-10 text-center text-slate-500 space-y-2 border border-dashed border-slate-200 rounded-lg">
            <Inbox className="w-8 h-8 mx-auto text-slate-300" aria-hidden="true" />
            <p className="text-sm font-medium">No hay condiciones comerciales registradas</p>
            <p className="text-xs">Cree un nuevo borrador en el formulario superior o ajuste el filtro.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2.5 px-3">SAP</th>
                  <th className="py-2.5 px-3">Alcance</th>
                  <th className="py-2.5 px-3">Modalidad</th>
                  <th className="py-2.5 px-3">Vigencia</th>
                  <th className="py-2.5 px-3">Supervisor</th>
                  <th className="py-2.5 px-3">Estado</th>
                  <th className="py-2.5 px-3">Detalle / Observacion</th>
                  {(esSupervisor || esAsistente) && <th className="py-2.5 px-3 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reglasFiltradas.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#0F2A4A]">{r.cliente}</td>
                    <td className="py-2.5 px-3">
                      {r.servicio || r.familia_servicio || "Todos los servicios"}
                    </td>
                    <td className="py-2.5 px-3">
                      {r.modalidad === "FREE_100" && "100% Free"}
                      {r.modalidad === "DESCUENTO_PCT" && `${r.valor_descuento}% Descuento`}
                      {r.modalidad === "CUOTA_CANTIDAD" &&
                        `Cuota ${r.cuota_consumida}/${r.cuota_limite}`}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {r.vigencia_desde} al {r.vigencia_termino}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 font-medium">
                      {r.supervisor_asignado_nombre || "Sin asignar"}
                    </td>
                    <td className="py-2.5 px-3">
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
                    <td className="py-2.5 px-3 text-slate-500">{r.observacion_rechazo || "-"}</td>
                    {(esSupervisor || esAsistente) && (
                      <td className="py-2.5 px-3 text-right">
                        {esSupervisor && r.estado === "APROBADA" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setErrorTabla("");
                              setExitoTabla("");
                              setReglaRevocar(r);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold transition-colors duration-150"
                          >
                            <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Revocar</span>
                          </button>
                        ) : esAsistente && r.estado === "RECHAZADA" ? (
                          <button
                            type="button"
                            onClick={() => precargarDesdeRechazada(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-semibold transition-colors duration-150"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Corregir y reenviar</span>
                          </button>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
        </>
      )}
    </MarcoAplicacion>
  );
}
