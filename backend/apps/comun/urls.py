from django.urls import path
from apps.comun.vistas import VistaSaludSistema

urlpatterns = [
    path("", VistaSaludSistema.as_view(), name="salud-sistema"),
]
