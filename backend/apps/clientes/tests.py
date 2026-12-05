from django.test import TestCase
from rest_framework.test import APIClient
from apps.clientes.models import ClienteSAP
from apps.usuarios.models import RolUsuario
from apps.usuarios.servicios import crear_usuario_con_rol


class PruebasClientesSAP(TestCase):
    def setUp(self):
        self.cliente_api = APIClient()
        self.asistente = crear_usuario_con_rol(
            "asistente_cli", "asistente_cli@msc03.local", "Password1.", RolUsuario.ASISTENTE
        )
        self.cliente_api.force_authenticate(user=self.asistente)
        self.cliente_prueba = ClienteSAP.objects.create(
            codigo_sap="0001004589",
            nombre_holding="Celulosa Arauco",
            razon_social="Celulosa Arauco y Constitucion S.A.",
            rut="93458000-1",
            estado="ACTIVO",
        )

    def test_listar_y_buscar_por_sap(self):
        respuesta = self.cliente_api.get("/api/v1/clientes/?buscar=0001004589")
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(len(respuesta.data), 1)

    def test_crear_cliente_con_sap_invalido_retorna_400(self):
        datos = {
            "codigo_sap": "12345678",
            "nombre_holding": "Holding Demo",
            "razon_social": "Demo S.A.",
            "rut": "76123456-7",
        }
        respuesta = self.cliente_api.post("/api/v1/clientes/", datos, format="json")
        self.assertEqual(respuesta.status_code, 400)

    def test_borrado_logico_no_elimina_fila(self):
        respuesta = self.cliente_api.delete("/api/v1/clientes/0001004589/")
        self.assertEqual(respuesta.status_code, 204)
        self.cliente_prueba.refresh_from_db()
        self.assertFalse(self.cliente_prueba.activo_logico)
        self.assertEqual(self.cliente_prueba.estado, "INACTIVO")
