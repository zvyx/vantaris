from rest_framework import serializers
from apps.auditoria.models import AuditoriaCicloVida, RegistroExportacion


class AuditoriaCicloVidaSerializador(serializers.ModelSerializer):
    usuario_nombre = serializers.CharField(source="usuario.username", read_only=True)

    class Meta:
        model = AuditoriaCicloVida
        fields = [
            "id",
            "regla_id",
            "codigo_sap",
            "accion",
            "usuario_nombre",
            "observaciones",
            "valor_anterior",
            "valor_nuevo",
            "creado_en",
        ]


class RegistroExportacionSerializador(serializers.ModelSerializer):
    usuario_nombre = serializers.CharField(source="usuario.username", read_only=True)

    class Meta:
        model = RegistroExportacion
        fields = ["id", "usuario_nombre", "filtro_codigo_sap", "cantidad_filas", "creado_en"]
