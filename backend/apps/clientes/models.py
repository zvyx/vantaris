from django.db import models
from apps.comun.utilidades import validar_codigo_sap, validar_rut


class EstadoCliente(models.TextChoices):
    ACTIVO = "ACTIVO", "Activo"
    INACTIVO = "INACTIVO", "Inactivo"


class ClienteSAP(models.Model):
    codigo_sap = models.CharField(
        max_length=10,
        primary_key=True,
        validators=[validar_codigo_sap],
    )
    nombre_holding = models.CharField(max_length=120)
    razon_social = models.CharField(max_length=150)
    rut = models.CharField(max_length=12, validators=[validar_rut])
    estado = models.CharField(
        max_length=15,
        choices=EstadoCliente.choices,
        default=EstadoCliente.ACTIVO,
    )
    # evita borrado fisico en base de datos
    activo_logico = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "clientes_sap"
        ordering = ["codigo_sap"]
        indexes = [
            models.Index(fields=["estado", "activo_logico"], name="idx_cliente_estado"),
            models.Index(fields=["nombre_holding"], name="idx_cliente_holding"),
        ]

    def __str__(self):
        return f"{self.codigo_sap} - {self.razon_social}"
