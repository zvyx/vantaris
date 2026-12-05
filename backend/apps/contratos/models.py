from django.db import models
from django.db.models import F, Q
from apps.clientes.models import ClienteSAP
from apps.comun.utilidades import generar_uuid_v7


class EstadoContrato(models.TextChoices):
    VIGENTE = "VIGENTE", "Vigente"
    VENCIDO = "VENCIDO", "Vencido"
    ANULADO = "ANULADO", "Anulado"


class ContratoMarco(models.Model):
    id = models.UUIDField(primary_key=True, default=generar_uuid_v7, editable=False)
    cliente = models.ForeignKey(
        ClienteSAP,
        on_delete=models.PROTECT,
        related_name="contratos",
        db_column="codigo_sap_id",
    )
    numero_contrato = models.CharField(max_length=40, unique=True)
    fecha_inicio = models.DateField()
    fecha_termino = models.DateField()
    estado = models.CharField(
        max_length=20,
        choices=EstadoContrato.choices,
        default=EstadoContrato.VIGENTE,
    )
    activo_logico = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "contratos_marco"
        ordering = ["-creado_en"]
        constraints = [
            models.CheckConstraint(
                condition=Q(fecha_termino__gte=F("fecha_inicio")),
                name="chk_contrato_fechas_validas",
            )
        ]

    def __str__(self):
        return f"{self.numero_contrato} ({self.cliente_id})"
