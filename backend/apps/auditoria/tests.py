from datetime import date
from django.test import TestCase
from rest_framework.test import APIClient
from apps.auditoria.models import AccionAuditoria, AuditoriaCicloVida, RegistroExportacion
from apps.auditoria.vistas import registrar_evento_ciclo_vida
from apps.clientes.models import ClienteSAP
from apps.comun.utilidades import generar_uuid_v7
from apps.contratos.models import ContratoMarco
from apps.reglas.models import CondicionComercial, ModalidadRegla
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

    def test_admin_exporta_todo_y_supervisor_solo_su_alcance(self):
        supervisor_2 = crear_usuario_con_rol(
            "supervisor_aud_2",
            "supervisor_aud_2@msc03.local",
            "Password1.",
            RolUsuario.SUPERVISOR,
        )
        admin = crear_usuario_con_rol(
            "admin_aud",
            "admin_aud@msc03.local",
            "Password1.",
            RolUsuario.ADMINISTRADOR,
        )
        cliente = ClienteSAP.objects.create(
            codigo_sap="0002001122",
            nombre_holding="Holding Sur",
            razon_social="Holding Sur S.A.",
            rut="76111222-3",
            estado="ACTIVO",
        )
        contrato = ContratoMarco.objects.create(
            cliente=cliente,
            numero_contrato="CTR-AUD-01",
            fecha_inicio=date(2026, 1, 1),
            fecha_termino=date(2026, 12, 31),
        )
        r1 = CondicionComercial.objects.create(
            contrato=contrato,
            cliente=cliente,
            modalidad=ModalidadRegla.FREE_100,
            vigencia_desde=date(2026, 1, 1),
            vigencia_termino=date(2026, 12, 31),
            creado_por=self.asistente,
            supervisor_asignado=self.supervisor,
        )
        r2 = CondicionComercial.objects.create(
            contrato=contrato,
            cliente=cliente,
            modalidad=ModalidadRegla.FREE_100,
            vigencia_desde=date(2026, 1, 1),
            vigencia_termino=date(2026, 12, 31),
            creado_por=self.asistente,
            supervisor_asignado=supervisor_2,
        )
        registrar_evento_ciclo_vida(r1.id, cliente.codigo_sap, AccionAuditoria.CREACION, self.asistente, {"r": 1})
        registrar_evento_ciclo_vida(r2.id, cliente.codigo_sap, AccionAuditoria.CREACION, self.asistente, {"r": 2})

        self.cliente_api.force_authenticate(user=self.supervisor)
        csv_s1 = self.cliente_api.get("/api/v1/auditoria/exportar-csv/?codigo_sap=0002001122")
        self.assertEqual(csv_s1.status_code, 200)
        cuerpo_s1 = csv_s1.content.decode("utf-8")
        self.assertIn(str(r1.id), cuerpo_s1)
        self.assertNotIn(str(r2.id), cuerpo_s1)

        self.cliente_api.force_authenticate(user=admin)
        csv_admin = self.cliente_api.get("/api/v1/auditoria/exportar-csv/")
        self.assertEqual(csv_admin.status_code, 200)
        cuerpo_admin = csv_admin.content.decode("utf-8")
        self.assertIn(str(r1.id), cuerpo_admin)
        self.assertIn(str(r2.id), cuerpo_admin)
