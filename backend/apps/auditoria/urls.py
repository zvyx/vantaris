from django.urls import path
from apps.auditoria.vistas import (
    VistaAuditoriaCicloVida,
    VistaExportarAuditoriaCSV,
    VistaLogsConsumo,
)

urlpatterns = [
    path("ciclo-vida/", VistaAuditoriaCicloVida.as_view(), name="auditoria-ciclo-vida"),
    path("consumos/", VistaLogsConsumo.as_view(), name="auditoria-consumos"),
    path("exportar-csv/", VistaExportarAuditoriaCSV.as_view(), name="auditoria-exportar-csv"),
]
