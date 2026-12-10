from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from apps.usuarios.vistas import (
    VistaDetalleUsuario,
    VistaIngreso,
    VistaListaCrearUsuarios,
    VistaLlavesApiFacturacion,
    VistaRevocarToken,
    VistaSupervisoresActivos,
    VistaVerificarMFA,
)

urlpatterns = [
    path("ingresar/", VistaIngreso.as_view(), name="usuarios-ingresar"),
    path("verificar-mfa/", VistaVerificarMFA.as_view(), name="usuarios-verificar-mfa"),
    path("renovar-token/", TokenRefreshView.as_view(), name="usuarios-renovar-token"),
    path("revocar-token/", VistaRevocarToken.as_view(), name="usuarios-revocar-token"),
    path("supervisores/", VistaSupervisoresActivos.as_view(), name="usuarios-supervisores"),
    path("llaves-api/", VistaLlavesApiFacturacion.as_view(), name="usuarios-llaves-api"),
    path("<uuid:perfil_id>/", VistaDetalleUsuario.as_view(), name="usuarios-detalle"),
    path("", VistaListaCrearUsuarios.as_view(), name="usuarios-lista-crear"),
]
