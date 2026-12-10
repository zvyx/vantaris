from datetime import timedelta
from unittest.mock import patch
from django.core import mail
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient
from apps.usuarios.models import CodigoMFA, RolUsuario
from apps.usuarios.servicios import crear_usuario_con_rol, rotar_llave_facturacion


class PruebasUsuariosSeguridad(TestCase):
    def setUp(self):
        self.cliente_api = APIClient()
        self.asistente = crear_usuario_con_rol(
            "asistente_seg", "asistente@msc03.local", "Password1.", RolUsuario.ASISTENTE
        )
        self.supervisor = crear_usuario_con_rol(
            "supervisor_seg", "supervisor@msc03.local", "Password1.", RolUsuario.SUPERVISOR
        )
        self.admin = crear_usuario_con_rol(
            "admin_seg", "admin@msc03.local", "Password1.", RolUsuario.ADMINISTRADOR
        )

    def test_ingreso_asistente_entrega_jwt_directo_y_revocacion(self):
        res = self.cliente_api.post(
            "/api/v1/usuarios/ingresar/",
            {"usuario": "asistente_seg", "clave": "Password1."},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.data["requiere_mfa"])
        token = res.data["access"]

        self.cliente_api.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        res_rev = self.cliente_api.post("/api/v1/usuarios/revocar-token/")
        self.assertEqual(res_rev.status_code, 200)

        # token revocado ya no accede a clientes
        res_cli = self.cliente_api.get("/api/v1/clientes/")
        self.assertEqual(res_cli.status_code, 403)

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_cp09_supervisor_requiere_mfa_y_rechaza_codigo_invalido_o_vencido(self):
        res = self.cliente_api.post(
            "/api/v1/usuarios/ingresar/",
            {"usuario": "supervisor_seg", "clave": "Password1."},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data["requiere_mfa"])
        self.assertEqual(len(mail.outbox), 1)

        # codigo erroneo
        res_mal = self.cliente_api.post(
            "/api/v1/usuarios/verificar-mfa/",
            {"usuario": "supervisor_seg", "codigo": "000000"},
            format="json",
        )
        self.assertEqual(res_mal.status_code, 401)

        # codigo valido expirado
        otp = CodigoMFA.objects.filter(usuario=self.supervisor).latest("creado_en")
        otp.expira_en = timezone.now() - timedelta(minutes=1)
        otp.save()
        res_exp = self.cliente_api.post(
            "/api/v1/usuarios/verificar-mfa/",
            {"usuario": "supervisor_seg", "codigo": otp.codigo},
            format="json",
        )
        self.assertEqual(res_exp.status_code, 401)

        # regenera vigencia y verifica con exito
        otp.expira_en = timezone.now() + timedelta(minutes=5)
        otp.save()
        res_ok = self.cliente_api.post(
            "/api/v1/usuarios/verificar-mfa/",
            {"usuario": "supervisor_seg", "codigo": otp.codigo},
            format="json",
        )
        self.assertEqual(res_ok.status_code, 200)
        self.assertIn("access", res_ok.data)

    @patch("apps.usuarios.servicios.send_mail", side_effect=TimeoutError("smtp caido"))
    def test_falla_servicio_externo_smtp_responde_503(self, mock_correo):
        res = self.cliente_api.post(
            "/api/v1/usuarios/ingresar/",
            {"usuario": "supervisor_seg", "clave": "Password1."},
            format="json",
        )
        self.assertEqual(res.status_code, 503)
        self.assertEqual(res.data["error"], "SMTP_NO_DISPONIBLE")

    def test_rotacion_llave_api_desactiva_llave_anterior(self):
        reg1, plana1 = rotar_llave_facturacion(self.admin)
        reg2, plana2 = rotar_llave_facturacion(self.admin)
        reg1.refresh_from_db()
        self.assertFalse(reg1.activa)
        self.assertTrue(reg2.activa)
        self.assertNotEqual(plana1, plana2)

    def test_crear_usuario_con_cartera_en_blanco_retorna_201(self):
        self.cliente_api.force_authenticate(user=self.admin)
        res = self.cliente_api.post(
            "/api/v1/usuarios/",
            {
                "usuario": "nuevo_sup",
                "correo": "nuevo_sup@msc03.local",
                "clave": "Password1.",
                "rol": RolUsuario.SUPERVISOR,
                "cartera_asignada": "",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["cartera_asignada"], "")
