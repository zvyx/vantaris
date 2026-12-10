from datetime import date
from decimal import Decimal
from django.test import TestCase
from rest_framework.test import APIClient
from apps.auditoria.models import AuditoriaCicloVida
from apps.clientes.models import ClienteSAP
from apps.contratos.models import ContratoMarco
from apps.reglas.models import CondicionComercial, EstadoRegla, ModalidadRegla
from apps.servicios.models import CatalogoServicio
from apps.usuarios.models import RolUsuario
from apps.usuarios.servicios import crear_usuario_con_rol, rotar_llave_facturacion


class PruebasReglasYCasosPlan(TestCase):
    def setUp(self):
        self.cliente_api = APIClient()
        self.asistente = crear_usuario_con_rol(
            "asistente_reg", "asistente_reg@msc03.local", "Password1.", RolUsuario.ASISTENTE
        )
        self.supervisor = crear_usuario_con_rol(
            "supervisor_reg", "supervisor_reg@msc03.local", "Password1.", RolUsuario.SUPERVISOR
        )
        self.admin = crear_usuario_con_rol(
            "admin_reg", "admin_reg@msc03.local", "Password1.", RolUsuario.ADMINISTRADOR
        )
        _, self.llave_plana = rotar_llave_facturacion(self.admin)

        self.cliente_activo = ClienteSAP.objects.create(
            codigo_sap="0001004589",
            nombre_holding="Celulosa Arauco",
            razon_social="Celulosa Arauco Filial Norte S.A.",
            rut="93458000-1",
            estado="ACTIVO",
        )
        self.cliente_inactivo = ClienteSAP.objects.create(
            codigo_sap="0003009988",
            nombre_holding="Cliente Suspendido",
            razon_social="Inactiva S.A.",
            rut="77111222-3",
            estado="INACTIVO",
        )
        self.contrato = ContratoMarco.objects.create(
            cliente=self.cliente_activo,
            numero_contrato="CTR-2026-001",
            fecha_inicio=date(2026, 1, 1),
            fecha_termino=date(2026, 12, 31),
        )
        self.serv1 = CatalogoServicio.objects.create(
            codigo_servicio="SERV-001",
            nombre="Servicio 1",
            familia="Familia 1",
            tarifa_base_usd=Decimal("100.00"),
        )
        self.serv2 = CatalogoServicio.objects.create(
            codigo_servicio="SERV-002",
            nombre="Servicio 2",
            familia="Familia 2",
            tarifa_base_usd=Decimal("200.00"),
        )

    def _crear_y_aprobar_regla(self, **kwargs):
        self.cliente_api.force_authenticate(user=self.asistente)
        datos = {
            "contrato": str(self.contrato.id),
            "cliente": self.cliente_activo.codigo_sap,
            "vigencia_desde": "2026-01-01",
            "vigencia_termino": "2026-12-31",
            **kwargs,
        }
        res_crea = self.cliente_api.post("/api/v1/reglas/", datos, format="json")
        self.assertEqual(res_crea.status_code, 201)
        regla_id = res_crea.data["id"]

        self.cliente_api.force_authenticate(user=self.supervisor)
        res_apr = self.cliente_api.post(f"/api/v1/reglas/{regla_id}/aprobar/")
        self.assertEqual(res_apr.status_code, 200)
        return regla_id

    def test_cp01_exencion_100_por_ciento_free(self):
        self._crear_y_aprobar_regla(
            servicio="SERV-001",
            modalidad=ModalidadRegla.FREE_100,
        )
        self.cliente_api.force_authenticate(user=None)
        res = self.cliente_api.post(
            "/api/v1/rules/evaluate",
            {"codigo_sap": "0001004589", "codigo_servicio": "SERV-001"},
            format="json",
            HTTP_X_API_KEY=self.llave_plana,
        )
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data["aplicada"])
        self.assertEqual(res.data["tarifa_final_usd"], 0.0)

    def test_cp02_y_cp03_cuota_descuenta_y_cobra_tarifa_estandar_al_agotarse(self):
        regla_id = self._crear_y_aprobar_regla(
            servicio="SERV-001",
            modalidad=ModalidadRegla.CUOTA_CANTIDAD,
            cuota_limite=5,
        )
        # simula 4 consumos previos
        CondicionComercial.objects.filter(id=regla_id).update(cuota_consumida=4)

        self.cliente_api.force_authenticate(user=None)
        # quinto evento: gratis y sube a 5
        res_5 = self.cliente_api.post(
            "/api/v1/rules/evaluate",
            {"codigo_sap": "0001004589", "codigo_servicio": "SERV-001"},
            format="json",
            HTTP_X_API_KEY=self.llave_plana,
        )
        self.assertEqual(res_5.status_code, 200)
        self.assertTrue(res_5.data["aplicada"])
        self.assertEqual(res_5.data["cuota_evento_actual"], 5)
        self.assertEqual(res_5.data["tarifa_final_usd"], 0.0)

        # sexto evento: cuota agotada, cobra tarifa base 100.0
        res_6 = self.cliente_api.post(
            "/api/v1/rules/evaluate",
            {"codigo_sap": "0001004589", "codigo_servicio": "SERV-001"},
            format="json",
            HTTP_X_API_KEY=self.llave_plana,
        )
        self.assertEqual(res_6.status_code, 200)
        self.assertFalse(res_6.data["aplicada"])
        self.assertEqual(res_6.data["motivo"], "CUOTA_AGOTADA")
        self.assertEqual(res_6.data["tarifa_final_usd"], 100.0)

    def test_cp04_cp05_cp06_casos_borde_api(self):
        self.cliente_api.force_authenticate(user=None)
        # cp04: sap 8 digitos -> 400
        r400 = self.cliente_api.post(
            "/api/v1/rules/evaluate",
            {"codigo_sap": "12345678", "codigo_servicio": "SERV-001"},
            format="json",
            HTTP_X_API_KEY=self.llave_plana,
        )
        self.assertEqual(r400.status_code, 400)
        self.assertEqual(r400.data["error"], "CODIGO_SAP_INVALIDO")

        # cp05: sap inexistente -> 404
        r404 = self.cliente_api.post(
            "/api/v1/rules/evaluate",
            {"codigo_sap": "9999999999", "codigo_servicio": "SERV-001"},
            format="json",
            HTTP_X_API_KEY=self.llave_plana,
        )
        self.assertEqual(r404.status_code, 404)
        self.assertEqual(r404.data["error"], "CLIENTE_NO_ENCONTRADO")

        # cp06: sap inactivo -> 422
        r422 = self.cliente_api.post(
            "/api/v1/rules/evaluate",
            {"codigo_sap": "0003009988", "codigo_servicio": "SERV-001"},
            format="json",
            HTTP_X_API_KEY=self.llave_plana,
        )
        self.assertEqual(r422.status_code, 422)
        self.assertEqual(r422.data["error"], "CLIENTE_INACTIVO")

    def test_cp07_precedencia_especifico_supera_global_y_familia(self):
        # regla global cliente: 15% descuento
        self._crear_y_aprobar_regla(
            modalidad=ModalidadRegla.DESCUENTO_PCT,
            valor_descuento="15.00",
        )
        # regla especifica serv-001: 100% free
        self._crear_y_aprobar_regla(
            servicio="SERV-001",
            modalidad=ModalidadRegla.FREE_100,
        )

        self.cliente_api.force_authenticate(user=None)
        # serv-001 usa especifico (0 usd)
        r_esp = self.cliente_api.post(
            "/api/v1/rules/evaluate",
            {"codigo_sap": "0001004589", "codigo_servicio": "SERV-001"},
            format="json",
            HTTP_X_API_KEY=self.llave_plana,
        )
        self.assertEqual(r_esp.status_code, 200)
        self.assertEqual(r_esp.data["nivel_precedencia"], "ESPECIFICO_SERVICIO")
        self.assertEqual(r_esp.data["tarifa_final_usd"], 0.0)

        # serv-002 usa global 15% de 200 = 170.0
        r_glob = self.cliente_api.post(
            "/api/v1/rules/evaluate",
            {"codigo_sap": "0001004589", "codigo_servicio": "SERV-002"},
            format="json",
            HTTP_X_API_KEY=self.llave_plana,
        )
        self.assertEqual(r_glob.status_code, 200)
        self.assertEqual(r_glob.data["nivel_precedencia"], "GLOBAL_CLIENTE")
        self.assertEqual(r_glob.data["tarifa_final_usd"], 170.0)

    def test_cp08_principio_4_ojos_y_rechazo_con_observacion_obligatoria(self):
        self.cliente_api.force_authenticate(user=self.asistente)
        res_crea = self.cliente_api.post(
            "/api/v1/reglas/",
            {
                "contrato": str(self.contrato.id),
                "cliente": "0001004589",
                "servicio": "SERV-001",
                "modalidad": ModalidadRegla.FREE_100,
                "vigencia_desde": "2026-01-01",
                "vigencia_termino": "2026-12-31",
            },
            format="json",
        )
        regla_id = res_crea.data["id"]

        # asistente no puede aprobar
        res_auto = self.cliente_api.post(f"/api/v1/reglas/{regla_id}/aprobar/")
        self.assertEqual(res_auto.status_code, 403)

        # rechazo sin observacion -> 400
        self.cliente_api.force_authenticate(user=self.supervisor)
        res_sin_obs = self.cliente_api.post(f"/api/v1/reglas/{regla_id}/rechazar/", {}, format="json")
        self.assertEqual(res_sin_obs.status_code, 400)

        # rechazo con observacion -> 200 y evento en auditoria
        res_con_obs = self.cliente_api.post(
            f"/api/v1/reglas/{regla_id}/rechazar/",
            {"observaciones": "falta respaldo de contrato firmado"},
            format="json",
        )
        self.assertEqual(res_con_obs.status_code, 200)
        self.assertEqual(res_con_obs.data["estado"], EstadoRegla.RECHAZADA)
        self.assertEqual(AuditoriaCicloVida.objects.filter(regla_id=regla_id, accion="RECHAZO").count(), 1)

    def test_bloquea_duplicado_en_borrador_y_permite_reenviar_tras_rechazo(self):
        self.cliente_api.force_authenticate(user=self.asistente)
        carga = {
            "contrato": str(self.contrato.id),
            "cliente": "0001004589",
            "servicio": "SERV-001",
            "modalidad": ModalidadRegla.DESCUENTO_PCT,
            "valor_descuento": "25.00",
            "vigencia_desde": "2026-03-01",
            "vigencia_termino": "2026-06-30",
        }
        primera = self.cliente_api.post("/api/v1/reglas/", carga, format="json")
        self.assertEqual(primera.status_code, 201)

        duplicada = self.cliente_api.post("/api/v1/reglas/", carga, format="json")
        self.assertEqual(duplicada.status_code, 409)
        self.assertIn("pendiente de revision", duplicada.data["error"])

        self.cliente_api.force_authenticate(user=self.supervisor)
        rechazo = self.cliente_api.post(
            f"/api/v1/reglas/{primera.data['id']}/rechazar/",
            {"observaciones": "corregir porcentaje a 20%"},
            format="json",
        )
        self.assertEqual(rechazo.status_code, 200)

        self.cliente_api.force_authenticate(user=self.asistente)
        reenvio = self.cliente_api.post(
            "/api/v1/reglas/",
            {**carga, "valor_descuento": "20.00"},
            format="json",
        )
        self.assertEqual(reenvio.status_code, 201)

    def test_asistente_solo_ve_sus_solicitudes_y_supervisor_asignado_evita_cruces(self):
        asistente_2 = crear_usuario_con_rol(
            "asistente_2", "asistente_2@msc03.local", "Password1.", RolUsuario.ASISTENTE
        )
        supervisor_2 = crear_usuario_con_rol(
            "supervisor_2", "supervisor_2@msc03.local", "Password1.", RolUsuario.SUPERVISOR
        )

        self.cliente_api.force_authenticate(user=self.asistente)
        res_r1 = self.cliente_api.post(
            "/api/v1/reglas/",
            {
                "contrato": str(self.contrato.id),
                "cliente": "0001004589",
                "servicio": "SERV-001",
                "modalidad": ModalidadRegla.FREE_100,
                "vigencia_desde": "2026-04-01",
                "vigencia_termino": "2026-04-30",
                "supervisor_asignado": self.supervisor.id,
            },
            format="json",
        )
        self.assertEqual(res_r1.status_code, 201)

        self.cliente_api.force_authenticate(user=asistente_2)
        res_r2 = self.cliente_api.post(
            "/api/v1/reglas/",
            {
                "contrato": str(self.contrato.id),
                "cliente": "0001004589",
                "servicio": "SERV-002",
                "modalidad": ModalidadRegla.FREE_100,
                "vigencia_desde": "2026-04-01",
                "vigencia_termino": "2026-04-30",
                "supervisor_asignado": supervisor_2.id,
            },
            format="json",
        )
        self.assertEqual(res_r2.status_code, 201)

        # cada asistente ve unicamente sus propias solicitudes
        self.cliente_api.force_authenticate(user=self.asistente)
        lista_a1 = self.cliente_api.get("/api/v1/reglas/")
        self.assertEqual([r["id"] for r in lista_a1.data], [res_r1.data["id"]])

        # cada supervisor ve unicamente las asignadas a el y no puede aprobar las de otro
        self.cliente_api.force_authenticate(user=supervisor_2)
        bandeja_s2 = self.cliente_api.get("/api/v1/reglas/?estado=BORRADOR")
        self.assertEqual([r["id"] for r in bandeja_s2.data], [res_r2.data["id"]])

        cruce = self.cliente_api.post(f"/api/v1/reglas/{res_r1.data['id']}/aprobar/")
        self.assertEqual(cruce.status_code, 403)

        self.cliente_api.force_authenticate(user=self.supervisor)
        aprobada = self.cliente_api.post(f"/api/v1/reglas/{res_r1.data['id']}/aprobar/")
        self.assertEqual(aprobada.status_code, 200)
