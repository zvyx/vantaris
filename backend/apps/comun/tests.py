from django.test import TestCase
from rest_framework.test import APIClient
from apps.comun.utilidades import generar_uuid_v7, validar_codigo_sap, validar_rut
from django.core.exceptions import ValidationError


class PruebasComun(TestCase):
    def setUp(self):
        self.cliente_api = APIClient()

    def test_generar_uuid_v7_valido(self):
        identificador = generar_uuid_v7()
        self.assertEqual(identificador.version, 7)

    def test_validar_codigo_sap_correcto_e_invalido(self):
        self.assertEqual(validar_codigo_sap("0001004589"), "0001004589")
        with self.assertRaises(ValidationError):
            validar_codigo_sap("12345678")
        with self.assertRaises(ValidationError):
            validar_codigo_sap("000100458A")

    def test_validar_rut_basico(self):
        self.assertEqual(validar_rut("76123456-k"), "76123456-K")
        with self.assertRaises(ValidationError):
            validar_rut("123")

    def test_endpoint_salud_responde_200(self):
        respuesta = self.cliente_api.get("/api/v1/salud/")
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data["estado"], "operativo")
