from rest_framework import serializers
from apps.servicios.models import CatalogoServicio


class CatalogoServicioSerializador(serializers.ModelSerializer):
    class Meta:
        model = CatalogoServicio
        fields = [
            "codigo_servicio",
            "nombre",
            "familia",
            "tarifa_base_usd",
            "vigente",
            "creado_en",
        ]
        read_only_fields = ["creado_en"]

    def validate_tarifa_base_usd(self, valor):
        if valor < 0:
            raise serializers.ValidationError("la tarifa base no puede ser negativa")
        return valor
