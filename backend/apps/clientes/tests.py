from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient
from apps.clientes.models import ClienteSAP
from apps.contratos.models import ContratoMarco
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

    def test_importar_csv_sap_solo_administrador(self):
        csv_contenido = (
            "codigo_sap;nombre_holding;razon_social;rut;estado_cliente;numero_contrato;fecha_inicio;fecha_termino;estado_contrato\n"
            "0004100001;Empresas CMPC;CMPC Celulosa S.A.;90222000-4;ACTIVO;CTR-CMPC-01;2026-01-01;2026-12-31;VIGENTE\n"
            "0004100001;Empresas CMPC;CMPC Celulosa S.A.;90222000-4;ACTIVO;CTR-CMPC-02;2026-02-01;2026-11-30;VIGENTE\n"
        ).encode("utf-8")

        archivo_asist = SimpleUploadedFile("sap.csv", csv_contenido, content_type="text/csv")
        res_bloqueado = self.cliente_api.post("/api/v1/clientes/importar-csv/", {"archivo": archivo_asist}, format="multipart")
        self.assertEqual(res_bloqueado.status_code, 403)

        admin = crear_usuario_con_rol("admin_cli", "admin_cli@msc03.local", "Password1.", RolUsuario.ADMINISTRADOR)
        self.cliente_api.force_authenticate(user=admin)
        archivo_admin = SimpleUploadedFile("sap.csv", csv_contenido, content_type="text/csv")
        res_ok = self.cliente_api.post("/api/v1/clientes/importar-csv/", {"archivo": archivo_admin}, format="multipart")
        self.assertEqual(res_ok.status_code, 200)
        self.assertEqual(res_ok.data["clientes_creados"], 1)
        self.assertEqual(res_ok.data["clientes_actualizados"], 1)
        self.assertEqual(res_ok.data["contratos_creados"], 2)
        self.assertEqual(ContratoMarco.objects.filter(cliente_id="0004100001").count(), 2)
