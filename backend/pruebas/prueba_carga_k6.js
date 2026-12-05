import http from "k6/http";
import { check } from "k6";

// prueba de carga recalibrada para entorno docker de un solo host (20 usuarios virtuales)
export const options = {
  vus: 20,
  duration: "30s",
  thresholds: {
    http_req_duration: ["p(95)<800"],
    http_req_failed: ["rate<0.01"],
  },
};

const urlBase = __ENV.API_URL || "http://localhost:8000";
const llaveApi = __ENV.API_KEY_FACTURACION || "llave-facturacion-local-reemplazar";

export default function () {
  const carga = JSON.stringify({
    codigo_sap: "0001004589",
    codigo_servicio: "SERV-001",
  });

  const parametros = {
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": llaveApi,
    },
  };

  const respuesta = http.post(`${urlBase}/api/v1/rules/evaluate`, carga, parametros);
  check(respuesta, {
    "estado http 200": (r) => r.status === 200,
  });
}
