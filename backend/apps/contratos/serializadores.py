from rest_framework import serializers
from apps.contratos.models import ContratoMarco


class ContratoMarcoSerializador(serializers.ModelSerializer):
    codigo_sap = serializers.CharField(source="cliente.codigo_sap", read_only=True)
    nombre_holding = serializers.CharField(source="cliente.nombre_holding", read_only=True)

    class Meta:
        model = ContratoMarco
        fields = [
            "id",
            "cliente",
            "codigo_sap",
            "nombre_holding",
            "numero_contrato",
            "fecha_inicio",
            "fecha_termino",
            "estado",
            "creado_en",
        ]
        read_only_fields = ["id", "creado_en"]

    def validate(self, atributos):
        inicio = atributos.get("fecha_inicio")
        termino = atributos.get("fecha_termino")
        if inicio and termino and termino < inicio:
            raise serializers.ValidationError(
                {"fecha_termino": "la fecha de termino no puede ser menor a la de inicio"}
            )
        return atributos
