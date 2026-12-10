const URL_BASE_API =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export interface SesionUsuario {
  access: string;
  refresh: string;
  rol: "ASISTENTE" | "SUPERVISOR" | "ADMINISTRADOR";
  usuario: string;
}

export interface RespuestaApi<T> {
  ok: boolean;
  estado: number;
  datos?: T;
  error?: string;
}

export function obtenerSesion(): SesionUsuario | null {
  if (typeof window === "undefined") return null;
  const crudo = localStorage.getItem("msc03_sesion");
  if (!crudo) return null;
  try {
    return JSON.parse(crudo) as SesionUsuario;
  } catch {
    return null;
  }
}

export function guardarSesion(sesion: SesionUsuario): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("msc03_sesion", JSON.stringify(sesion));
}

export function limpiarSesion(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("msc03_sesion");
}

function extraerMensajeError(cuerpo: unknown, estado: number): string {
  if (!cuerpo || typeof cuerpo !== "object") {
    return `error del servidor (http ${estado})`;
  }
  const obj = cuerpo as Record<string, unknown>;
  if (typeof obj.error === "string") return obj.error;
  if (typeof obj.mensaje === "string") return obj.mensaje;
  if (typeof obj.detail === "string") return obj.detail;
  const primeraClave = Object.keys(obj)[0];
  if (primeraClave) {
    const val = obj[primeraClave];
    if (Array.isArray(val) && typeof val[0] === "string") {
      return `${primeraClave}: ${val[0]}`;
    }
    if (typeof val === "string") return `${primeraClave}: ${val}`;
  }
  return `error en solicitud (http ${estado})`;
}

export async function peticionApi<T>(
  ruta: string,
  opciones: RequestInit = {},
  requiereAuth = true
): Promise<RespuestaApi<T>> {
  const cabeceras: Record<string, string> = {
    "Content-Type": "application/json",
    ...((opciones.headers as Record<string, string>) || {}),
  };

  if (requiereAuth) {
    const sesion = obtenerSesion();
    if (sesion?.access) {
      cabeceras["Authorization"] = `Bearer ${sesion.access}`;
    }
  }

  try {
    const respuesta = await fetch(`${URL_BASE_API}${ruta}`, {
      ...opciones,
      headers: cabeceras,
    });

    if (respuesta.status === 204) {
      return { ok: true, estado: 204 };
    }

    let cuerpo: unknown = null;
    try {
      cuerpo = await respuesta.json();
    } catch {
      cuerpo = null;
    }

    if (!respuesta.ok) {
      if (respuesta.status === 401 && requiereAuth) {
        limpiarSesion();
      }
      return {
        ok: false,
        estado: respuesta.status,
        error: extraerMensajeError(cuerpo, respuesta.status),
        datos: cuerpo as T,
      };
    }

    return { ok: true, estado: respuesta.status, datos: cuerpo as T };
  } catch {
    return {
      ok: false,
      estado: 0,
      error: "no hay conexion con el servidor api (verifique que el backend este activo)",
    };
  }
}

export async function descargarCsvApi(ruta: string): Promise<{ ok: boolean; error?: string }> {
  const sesion = obtenerSesion();
  const cabeceras: Record<string, string> = {};
  if (sesion?.access) {
    cabeceras["Authorization"] = `Bearer ${sesion.access}`;
  }
  try {
    const respuesta = await fetch(`${URL_BASE_API}${ruta}`, { headers: cabeceras });
    if (!respuesta.ok) {
      let cuerpo: unknown = null;
      try {
        cuerpo = await respuesta.json();
      } catch {
        cuerpo = null;
      }
      return { ok: false, error: extraerMensajeError(cuerpo, respuesta.status) };
    }
    const archivo = await respuesta.blob();
    const urlObjeto = URL.createObjectURL(archivo);
    const enlace = document.createElement("a");
    enlace.href = urlObjeto;
    enlace.download = "auditoria_msc03.csv";
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(urlObjeto);
    return { ok: true };
  } catch {
    return { ok: false, error: "no hay conexion con el servidor para exportar el archivo" };
  }
}

export async function subirArchivoApi<T>(
  ruta: string,
  formData: FormData
): Promise<RespuestaApi<T>> {
  const sesion = obtenerSesion();
  const cabeceras: Record<string, string> = {};
  if (sesion?.access) {
    cabeceras["Authorization"] = `Bearer ${sesion.access}`;
  }
  try {
    const respuesta = await fetch(`${URL_BASE_API}${ruta}`, {
      method: "POST",
      headers: cabeceras,
      body: formData,
    });
    let cuerpo: unknown = null;
    try {
      cuerpo = await respuesta.json();
    } catch {
      cuerpo = null;
    }
    if (!respuesta.ok) {
      if (respuesta.status === 401) {
        limpiarSesion();
      }
      return {
        ok: false,
        estado: respuesta.status,
        error: extraerMensajeError(cuerpo, respuesta.status),
        datos: cuerpo as T,
      };
    }
    return { ok: true, estado: respuesta.status, datos: cuerpo as T };
  } catch {
    return {
      ok: false,
      estado: 0,
      error: "no hay conexion con el servidor api para subir el archivo",
    };
  }
}
