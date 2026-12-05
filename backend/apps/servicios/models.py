from django.db import models
from django.db.models import Q


class CatalogoServicio(models.Model):
    codigo_servicio = models.CharField(max_length=20, primary_key=True)
    nombre = models.CharField(max_length=120)
    familia = models.CharField(max_length=50)
    tarifa_base_usd = models.DecimalField(max_digits=10, decimal_places=2)
    vigente = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "catalogo_servicios"
        ordering = ["codigo_servicio"]
        constraints = [
            models.CheckConstraint(
                condition=Q(tarifa_base_usd__gte=0),
                name="chk_tarifa_base_no_negativa",
            )
        ]
        indexes = [
            models.Index(fields=["familia", "vigente"], name="idx_servicio_familia"),
        ]

    def __str__(self):
        return f"{self.codigo_servicio} - {self.nombre}"
