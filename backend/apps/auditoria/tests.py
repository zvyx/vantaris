from datetime import date
from django.test import TestCase
from rest_framework.test import APIClient
from apps.auditoria.models import AccionAuditoria, AuditoriaCicloVida, RegistroExportacion
from apps.auditoria.vistas import registrar_evento_ciclo_vida
from apps.comun.utilidades import generar_uuid_v7
from apps.usuarios.models import RolUsuario
from apps.usuarios.servicios import crear_usuario_con_rol


class PruebasAuditoria(TestCase):
    def setUp(self):
        self.cliente_api = APIClient()
        self.asistente = crear_usuario_con_rol(
            "asistente_aud",
            "asistente_aud@msc03.local",
            "Password1.",
            RolUsuario.ASISTENTE,
            cartera="0001004589",
        )
        self.supervisor = crear_usuario_con_rol(
            "supervisor_aud",
            "supervisor_aud@msc03.local",
            "Password1.",
            RolUsuario.SUPERVISOR,
        )
        self.evento = registrar_evento_ciclo_vida(
            regla_id=generar_uuid_v7(),
            codigo_sap="0001004589",
            accion=AccionAuditoria.CREACION,
            usuario=self.asistente,
            valor_nuevo={"estado": "BORRADOR"},
        )

    def test_tabla_auditoria_impide_borrado_fisico(self):
        with self.assertRaises(PermissionError):
            self.evento.delete()

    def test_cal06_asistente_no_puede_exportar_otra_cartera(self):
        self.cliente_api.force_authenticate(user=self.asistente)
        res_bloqueado = self.cliente_api.get("/api/v1/auditoria/exportar-csv/?codigo_sap=0002001122")
        self.assertEqual(res_bloqueado.status_code, 403)

        res_ok = self.cliente_api.get("/api/v1/auditoria/exportar-csv/?codigo_sap=0001004589")
        self.assertEqual(res_ok.status_code, 200)
        self.assertEqual(RegistroExportacion.objects.count(), 1)
