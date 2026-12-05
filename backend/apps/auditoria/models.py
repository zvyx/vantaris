from django.contrib.auth.models import User
from django.db import models
from apps.comun.utilidades import generar_uuid_v7


class AccionAuditoria(models.TextChoices):
    CREACION = "CREACION", "Creacion"
    APROBACION = "APROBACION", "Aprobacion"
    RECHAZO = "RECHAZO", "Rechazo"
    BAJA_LOGICA = "BAJA_LOGICA", "Baja logica"


class AuditoriaCicloVida(models.Model):
    id = models.UUIDField(primary_key=True, default=generar_uuid_v7, editable=False)
    regla_id = models.UUIDField(db_index=True)
    codigo_sap = models.CharField(max_length=10, db_index=True)
    accion = models.CharField(max_length=20, choices=AccionAuditoria.choices)
    usuario = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name="eventos_auditoria",
    )
    observaciones = models.TextField(blank=True, default="")
    valor_anterior = models.JSONField(null=True, blank=True)
    valor_nuevo = models.JSONField()
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "auditoria_ciclo_vida"
        ordering = ["-creado_en"]
        indexes = [
            models.Index(fields=["regla_id", "-creado_en"], name="idx_auditoria_regla"),
        ]

    # bloquea borrado fisico a nivel de aplicacion
    def delete(self, *args, **kwargs):
        raise PermissionError("la tabla de auditoria es inmutable")


class RegistroExportacion(models.Model):
    id = models.UUIDField(primary_key=True, default=generar_uuid_v7, editable=False)
    usuario = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name="exportaciones_realizadas",
    )
    filtro_codigo_sap = models.CharField(max_length=10, blank=True, default="")
    cantidad_filas = models.PositiveIntegerField(default=0)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "registros_exportacion"
        ordering = ["-creado_en"]
