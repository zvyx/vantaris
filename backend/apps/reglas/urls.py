from django.urls import path
from apps.reglas.vistas import (
    VistaAprobarRegla,
    VistaListaCrearReglas,
    VistaRechazarRegla,
    VistaRevocarRegla,
    VistaSimularRegla,
)

urlpatterns = [
    path("", VistaListaCrearReglas.as_view(), name="reglas-lista-crear"),
    path("simular/", VistaSimularRegla.as_view(), name="reglas-simular"),
    path("<uuid:regla_id>/aprobar/", VistaAprobarRegla.as_view(), name="reglas-aprobar"),
    path("<uuid:regla_id>/rechazar/", VistaRechazarRegla.as_view(), name="reglas-rechazar"),
    path("<uuid:regla_id>/", VistaRevocarRegla.as_view(), name="reglas-revocar"),
]
