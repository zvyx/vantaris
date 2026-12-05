from django.urls import path
from apps.servicios.vistas import VistaDetalleServicio, VistaListaCrearServicios

urlpatterns = [
    path("", VistaListaCrearServicios.as_view(), name="servicios-lista-crear"),
    path("<str:codigo_servicio>/", VistaDetalleServicio.as_view(), name="servicios-detalle"),
]
