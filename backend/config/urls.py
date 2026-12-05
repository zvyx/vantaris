from django.contrib import admin
from django.urls import include, path
from apps.reglas.vistas import EvaluarReglaVista

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/salud/", include("apps.comun.urls")),
    path("api/v1/usuarios/", include("apps.usuarios.urls")),
    path("api/v1/clientes/", include("apps.clientes.urls")),
    path("api/v1/servicios/", include("apps.servicios.urls")),
    path("api/v1/contratos/", include("apps.contratos.urls")),
    path("api/v1/reglas/", include("apps.reglas.urls")),
    path("api/v1/auditoria/", include("apps.auditoria.urls")),
    path("api/v1/rules/evaluate", EvaluarReglaVista.as_view(), name="evaluar-regla"),
    path("api/v1/rules/evaluate/", EvaluarReglaVista.as_view(), name="evaluar-regla-barra"),
]
