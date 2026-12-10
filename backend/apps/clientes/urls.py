from django.urls import path
from apps.clientes.vistas import (
    VistaDetalleCliente,
    VistaImportarClientesCSV,
    VistaListaCrearClientes,
)

urlpatterns = [
    path("", VistaListaCrearClientes.as_view(), name="clientes-lista-crear"),
    path("importar-csv/", VistaImportarClientesCSV.as_view(), name="clientes-importar-csv"),
    path("<str:codigo_sap>/", VistaDetalleCliente.as_view(), name="clientes-detalle"),
]
