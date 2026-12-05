from rest_framework import serializers
from apps.clientes.models import ClienteSAP
from apps.comun.utilidades import validar_codigo_sap, validar_rut


class ClienteSAPSerializador(serializers.ModelSerializer):
    class Meta:
        model = ClienteSAP
        fields = [
            "codigo_sap",
            "nombre_holding",
            "razon_social",
            "rut",
            "estado",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = ["creado_en", "actualizado_en"]

    def validate_codigo_sap(self, valor):
        return validar_codigo_sap(valor)

    def validate_rut(self, valor):
        return validar_rut(valor)
