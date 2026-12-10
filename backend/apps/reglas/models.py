from django.contrib.auth.models import User
from django.db import models
from django.db.models import F, Q
from apps.clientes.models import ClienteSAP
from apps.comun.utilidades import generar_uuid_v7
from apps.contratos.models import ContratoMarco
from apps.servicios.models import CatalogoServicio


class ModalidadRegla(models.TextChoices):
    FREE_100 = "FREE_100", "Exencion 100%"
    CUOTA_CANTIDAD = "CUOTA_CANTIDAD", "Free por cuota"
    DESCUENTO_PCT = "DESCUENTO_PCT", "Descuento porcentual"


class EstadoRegla(models.TextChoices):
    BORRADOR = "BORRADOR", "Borrador"
    APROBADA = "APROBADA", "Aprobada"
    RECHAZADA = "RECHAZADA", "Rechazada"
    REVOCADA = "REVOCADA", "Revocada"


class CondicionComercial(models.Model):
    id = models.UUIDField(primary_key=True, default=generar_uuid_v7, editable=False)
    contrato = models.ForeignKey(
        ContratoMarco,
        on_delete=models.PROTECT,
        related_name="condiciones",
    )
    cliente = models.ForeignKey(
        ClienteSAP,
        on_delete=models.PROTECT,
        related_name="condiciones",
        db_column="codigo_sap_id",
    )
    servicio = models.ForeignKey(
        CatalogoServicio,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="condiciones",
        db_column="codigo_servicio_id",
    )
    familia_servicio = models.CharField(max_length=50, blank=True, default="")
    modalidad = models.CharField(max_length=20, choices=ModalidadRegla.choices)
    valor_descuento = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    cuota_limite = models.IntegerField(null=True, blank=True)
    cuota_consumida = models.IntegerField(default=0)
    vigencia_desde = models.DateField()
    vigencia_termino = models.DateField()
    estado = models.CharField(
        max_length=20,
        choices=EstadoRegla.choices,
        default=EstadoRegla.BORRADOR,
    )
    permitir_acumulacion = models.BooleanField(default=False)
    creado_por = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name="condiciones_creadas",
    )
    supervisor_asignado = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="condiciones_asignadas",
    )
    aprobado_por = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="condiciones_aprobadas",
    )
    observacion_rechazo = models.TextField(blank=True, default="")
    activo_logico = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "condiciones_comerciales"
        ordering = ["-creado_en"]
        indexes = [
            models.Index(
                fields=["cliente", "estado", "activo_logico"],
                name="idx_regla_cliente_estado",
            ),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(vigencia_termino__gte=F("vigencia_desde")),
                name="chk_regla_fechas_validas",
            ),
            models.CheckConstraint(
                condition=Q(valor_descuento__isnull=True)
                | (Q(valor_descuento__gte=1) & Q(valor_descuento__lte=90)),
                name="chk_regla_descuento_rango",
            ),
            models.CheckConstraint(
                condition=Q(cuota_limite__isnull=True)
                | (
                    Q(cuota_limite__gt=0)
                    & Q(cuota_consumida__gte=0)
                    & Q(cuota_consumida__lte=F("cuota_limite"))
                ),
                name="chk_regla_cuotas_validas",
            ),
            # impide dos reglas aprobadas activas para el mismo cliente y alcance
            models.UniqueConstraint(
                fields=["cliente", "servicio", "familia_servicio"],
                condition=Q(estado="APROBADA", activo_logico=True),
                name="uniq_regla_aprobada_por_alcance",
            ),
        ]

    # evita borrado fisico en base de datos
    def delete(self, *args, **kwargs):
        raise PermissionError("use baja logica en lugar de borrado fisico")

    def __str__(self):
        return f"{self.cliente_id} - {self.modalidad} ({self.estado})"
