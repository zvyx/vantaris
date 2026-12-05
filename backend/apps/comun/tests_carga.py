from django.core.management import call_command
from django.test import TestCase
from apps.clientes.models import ClienteSAP
from apps.contratos.models import ContratoMarco
from apps.servicios.models import CatalogoServicio


class PruebasCargaInicial(TestCase):
    def test_carga_400_servicios_genericos_es_idempotente(self):
        call_command("cargar_datos_iniciales")
        self.assertEqual(CatalogoServicio.objects.count(), 400)
        self.assertEqual(ClienteSAP.objects.count(), 4)
        self.assertEqual(ContratoMarco.objects.count(), 3)

        primero = CatalogoServicio.objects.get(codigo_servicio="SERV-001")
        ultimo = CatalogoServicio.objects.get(codigo_servicio="SERV-400")
        self.assertEqual(primero.nombre, "Servicio 1")
        self.assertEqual(ultimo.nombre, "Servicio 400")

        # segunda ejecucion no duplica registros
        call_command("cargar_datos_iniciales")
        self.assertEqual(CatalogoServicio.objects.count(), 400)
