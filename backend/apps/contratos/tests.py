from datetime import date
from django.test import TestCase
from rest_framework.test import APIClient
from apps.clientes.models import ClienteSAP
from apps.usuarios.models import RolUsuario
from apps.usuarios.servicios import crear_usuario_con_rol


class PruebasContratosMarco(TestCase):
    def setUp(self):
        self.cliente_api = APIClient()
        self.asistente = crear_usuario_con_rol(
            "asistente_ctr", "asistente_ctr@msc03.local", "Password1.", RolUsuario.ASISTENTE
        )
        self.cliente_api.force_authenticate(user=self.asistente)
        self.cliente = ClienteSAP.objects.create(
            codigo_sap="0001004589",
            nombre_holding="Celulosa Arauco",
            razon_social="Celulosa Arauco y Constitucion S.A.",
            rut="93458000-1",
        )

    def test_crear_contrato_valido_e_invalido(self):
        datos_ok = {
            "cliente": "0001004589",
            "numero_contrato": "CTR-2026-001",
            "fecha_inicio": "2026-01-01",
            "fecha_termino": "2026-12-31",
        }
        res_ok = self.cliente_api.post("/api/v1/contratos/", datos_ok, format="json")
        self.assertEqual(res_ok.status_code, 201)

        datos_mal = {
            "cliente": "0001004589",
            "numero_contrato": "CTR-2026-002",
            "fecha_inicio": date(2026, 12, 31).isoformat(),
            "fecha_termino": date(2026, 1, 1).isoformat(),
        }
        res_mal = self.cliente_api.post("/api/v1/contratos/", datos_mal, format="json")
        self.assertEqual(res_mal.status_code, 400)
