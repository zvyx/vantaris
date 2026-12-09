import os
import re
import time
from concurrent.futures import ThreadPoolExecutor
import requests

BASE = os.getenv("API_URL", "http://localhost:8000/api/v1")
MAILPIT = os.getenv("MAILPIT_URL", "http://localhost:8025/api/v1")
FRONT = os.getenv("FRONT_URL", "http://localhost:3000")
LLAVE_API = os.getenv("API_KEY_FACTURACION", "")
USR_SUPERVISOR = os.getenv("USUARIO_SUPERVISOR_INICIAL", "")
USR_ASISTENTE = os.getenv("USUARIO_ASISTENTE_INICIAL", "")
CLAVE_PRUEBA = os.getenv("CLAVE_USUARIOS_INICIALES", "")

print("1) Verificando salud SQL + MongoDB...")
r_salud = requests.get(f"{BASE}/salud/", timeout=5)
print("  /salud/:", r_salud.status_code, r_salud.json())
assert r_salud.status_code == 200
assert r_salud.json()["base_relacional"]["conectado"] is True
assert r_salud.json()["base_documental"]["conectado"] is True

print("2) Probando login + MFA real en Mailpit para supervisor...")
r_sup_login = requests.post(
    f"{BASE}/usuarios/ingresar/",
    json={"usuario": USR_SUPERVISOR, "clave": CLAVE_PRUEBA},
    timeout=5,
)
assert r_sup_login.status_code == 200 and r_sup_login.json()["requiere_mfa"] is True

# leer ultimo correo en mailpit
r_msgs = requests.get(f"{MAILPIT}/messages", timeout=5)
msgs = r_msgs.json().get("messages", [])
assert len(msgs) >= 1, "No llego correo MFA a Mailpit"
msg_id = msgs[0]["ID"]
r_msg_det = requests.get(f"{MAILPIT}/message/{msg_id}", timeout=5)
texto_correo = r_msg_det.json().get("Text", "")
coincidencia = re.search(r"\b(\d{6})\b", texto_correo)
assert coincidencia, f"No se encontro codigo OTP en correo: {texto_correo}"
codigo_otp = coincidencia.group(1)
print(f"  Codigo OTP recibido en Mailpit: {codigo_otp}")

r_mfa = requests.post(
    f"{BASE}/usuarios/verificar-mfa/",
    json={"usuario": USR_SUPERVISOR, "codigo": codigo_otp},
    timeout=5,
)
assert r_mfa.status_code == 200
token_supervisor = r_mfa.json()["access"]
print("  Supervisor autenticado con MFA OK.")

print("3) Login asistente + creacion y aprobacion 4 ojos de cuota=1...")
r_asis = requests.post(
    f"{BASE}/usuarios/ingresar/",
    json={"usuario": USR_ASISTENTE, "clave": CLAVE_PRUEBA},
    timeout=5,
)
assert r_asis.status_code == 200
token_asistente = r_asis.json()["access"]

r_ctrs = requests.get(
    f"{BASE}/contratos/?codigo_sap=0001004589",
    headers={"Authorization": f"Bearer {token_asistente}"},
    timeout=5,
)
contrato_id = r_ctrs.json()[0]["id"]

# verificar si ya existe una regla aprobada previa para serv-001 (idempotente)
r_exist = requests.get(
    f"{BASE}/reglas/?codigo_sap=0001004589&estado=APROBADA",
    headers={"Authorization": f"Bearer {token_asistente}"},
    timeout=5,
)
for regla_prev in r_exist.json():
    if regla_prev["servicio"] == "SERV-001":
        requests.delete(
            f"{BASE}/reglas/{regla_prev['id']}/",
            headers={"Authorization": f"Bearer {token_supervisor}"},
            json={"motivo": "limpieza prueba e2e"},
            timeout=5,
        )

r_crea = requests.post(
    f"{BASE}/reglas/",
    headers={"Authorization": f"Bearer {token_asistente}"},
    json={
        "contrato": contrato_id,
        "cliente": "0001004589",
        "servicio": "SERV-001",
        "modalidad": "CUOTA_CANTIDAD",
        "cuota_limite": 1,
        "vigencia_desde": "2026-01-01",
        "vigencia_termino": "2026-12-31",
    },
    timeout=5,
)
assert r_crea.status_code == 201, r_crea.text
regla_id = r_crea.json()["id"]

r_apr = requests.post(
    f"{BASE}/reglas/{regla_id}/aprobar/",
    headers={"Authorization": f"Bearer {token_supervisor}"},
    timeout=5,
)
assert r_apr.status_code == 200, r_apr.text
print(f"  Regla cuota=1 creada y aprobada: {regla_id}")

print("4) Prueba de concurrencia real: 5 peticiones simultaneas a POST /api/v1/rules/evaluate...")
def invocar_evaluador(_):
    t0 = time.perf_counter()
    res = requests.post(
        f"{BASE}/rules/evaluate",
        headers={"X-API-Key": LLAVE_API},
        json={"codigo_sap": "0001004589", "codigo_servicio": "SERV-001"},
        timeout=5,
    )
    ms = round((time.perf_counter() - t0) * 1000, 2)
    return res.status_code, res.json(), ms

with ThreadPoolExecutor(max_workers=5) as pool:
    resultados = list(pool.map(invocar_evaluador, range(5)))

aplicadas = [r for r in resultados if r[1].get("aplicada") is True]
agotadas = [r for r in resultados if r[1].get("motivo") == "CUOTA_AGOTADA"]
latencias = [r[2] for r in resultados]
print(f"  Aplicadas: {len(aplicadas)}, Agotadas: {len(agotadas)}, Latencias ms: {latencias}")
assert len(aplicadas) == 1, f"Se esperaba exactamente 1 aplicada, fueron {len(aplicadas)}"
assert len(agotadas) == 4, f"Se esperaban 4 agotadas, fueron {len(agotadas)}"

# esperar brevemente el hilo asincrono de mongo
time.sleep(0.6)
print("5) Verificando logs reales en MongoDB (/auditoria/consumos/)...")
r_logs = requests.get(
    f"{BASE}/auditoria/consumos/?codigo_sap=0001004589",
    headers={"Authorization": f"Bearer {token_supervisor}"},
    timeout=5,
)
assert r_logs.status_code == 200
logs = r_logs.json()
print(f"  Logs registrados en MongoDB: {len(logs)}")
assert len(logs) >= 5

print("6) Verificando frontend Next.js en localhost:3000...")
for ruta in ["/", "/ingreso", "/condiciones", "/aprobaciones", "/simulador-reportes", "/administracion"]:
    r_f = requests.get(f"{FRONT}{ruta}", timeout=10)
    print(f"  GET {ruta} -> HTTP {r_f.status_code}")
    assert r_f.status_code == 200

print("TODAS LAS PRUEBAS E2E EN DOCKER PASARON EXITOSAMENTE!")
