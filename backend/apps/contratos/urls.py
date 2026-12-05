from django.urls import path
from apps.contratos.vistas import VistaDetalleContrato, VistaListaCrearContratos

urlpatterns = [
    path("", VistaListaCrearContratos.as_view(), name="contratos-lista-crear"),
    path("<uuid:contrato_id>/", VistaDetalleContrato.as_view(), name="contratos-detalle"),
]
