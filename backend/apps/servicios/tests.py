from decimal import Decimal
from django.test import TestCase
from rest_framework.test import APIClient
from apps.servicios.models import CatalogoServicio
from apps.usuarios.models import RolUsuario
from apps.usuarios.servicios import crear_usuario_con_rol


class PruebasCatalogoServicios(TestCase):
    def setUp(self):
        self.cliente_api = APIClient()
        self.admin = crear_usuario_con_rol(
            "admin_serv", "admin_serv@msc03.local", "Password1.", RolUsuario.ADMINISTRADOR
        )
        self.cliente_api.force_authenticate(user=self.admin)
        for indice in range(1, 6):
            CatalogoServicio.objects.create(
                codigo_servicio=f"SERV-{indice:03d}",
                nombre=f"Servicio {indice}",
                familia="Familia 1",
                tarifa_base_usd=Decimal("100.00"),
            )

    def test_listar_servicios_paginado(self):
        respuesta = self.cliente_api.get("/api/v1/servicios/")
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data["count"], 5)

        respuesta_limite = self.cliente_api.get("/api/v1/servicios/?limite=2")
        self.assertEqual(respuesta_limite.status_code, 200)
        self.assertEqual(len(respuesta_limite.data["results"]), 2)

        respuesta_400 = self.cliente_api.get("/api/v1/servicios/?limite=400")
        self.assertEqual(respuesta_400.status_code, 200)
        self.assertEqual(len(respuesta_400.data["results"]), 5)

    def test_rechazar_tarifa_negativa(self):
        datos = {
            "codigo_servicio": "SERV-999",
            "nombre": "Servicio 999",
            "familia": "Familia 1",
            "tarifa_base_usd": "-10.00",
        }
        respuesta = self.cliente_api.post("/api/v1/servicios/", datos, format="json")
        self.assertEqual(respuesta.status_code, 400)
