from django.urls import path
from apps.clientes.vistas import VistaDetalleCliente, VistaListaCrearClientes

urlpatterns = [
    path("", VistaListaCrearClientes.as_view(), name="clientes-lista-crear"),
    path("<str:codigo_sap>/", VistaDetalleCliente.as_view(), name="clientes-detalle"),
]
