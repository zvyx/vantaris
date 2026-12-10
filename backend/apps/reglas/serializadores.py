from rest_framework import serializers
from apps.reglas.models import CondicionComercial, ModalidadRegla
from apps.usuarios.models import RolUsuario


class CondicionComercialSerializador(serializers.ModelSerializer):
    creado_por_nombre = serializers.CharField(source="creado_por.username", read_only=True)
    supervisor_asignado_nombre = serializers.CharField(
        source="supervisor_asignado.username",
        read_only=True,
        default=None,
    )
    aprobado_por_nombre = serializers.CharField(source="aprobado_por.username", read_only=True, default=None)

    class Meta:
        model = CondicionComercial
        fields = [
            "id",
            "contrato",
            "cliente",
            "servicio",
            "familia_servicio",
            "modalidad",
            "valor_descuento",
            "cuota_limite",
            "cuota_consumida",
            "vigencia_desde",
            "vigencia_termino",
            "estado",
            "permitir_acumulacion",
            "creado_por_nombre",
            "supervisor_asignado",
            "supervisor_asignado_nombre",
            "aprobado_por_nombre",
            "observacion_rechazo",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = [
            "id",
            "cuota_consumida",
            "estado",
            "creado_por_nombre",
            "supervisor_asignado_nombre",
            "aprobado_por_nombre",
            "observacion_rechazo",
            "creado_en",
            "actualizado_en",
        ]

    def validate(self, atributos):
        desde = atributos.get("vigencia_desde")
        termino = atributos.get("vigencia_termino")
        if desde and termino and termino < desde:
            raise serializers.ValidationError({"vigencia_termino": "fecha termino menor a inicio"})

        modalidad = atributos.get("modalidad")
        descuento = atributos.get("valor_descuento")
        cuota = atributos.get("cuota_limite")

        if modalidad == ModalidadRegla.DESCUENTO_PCT:
            if descuento is None or descuento < 1 or descuento > 90:
                raise serializers.ValidationError({"valor_descuento": "debe estar entre 1% y 90%"})
        elif modalidad == ModalidadRegla.CUOTA_CANTIDAD:
            if cuota is None or cuota <= 0:
                raise serializers.ValidationError({"cuota_limite": "la cuota debe ser mayor a cero"})

        servicio = atributos.get("servicio")
        familia = atributos.get("familia_servicio", "")
        if servicio and familia:
            raise serializers.ValidationError(
                "indique servicio especifico o familia_servicio, no ambos a la vez"
            )

        supervisor_asignado = atributos.get("supervisor_asignado")
        if supervisor_asignado is not None:
            perfil = getattr(supervisor_asignado, "perfil", None)
            if (
                not supervisor_asignado.is_active
                or not perfil
                or not perfil.activo_logico
                or perfil.rol != RolUsuario.SUPERVISOR
            ):
                raise serializers.ValidationError(
                    {"supervisor_asignado": "el usuario seleccionado debe ser un supervisor activo"}
                )
        return atributos


class EvaluacionEntradaSerializador(serializers.Serializer):
    codigo_sap = serializers.CharField(required=True, allow_blank=True)
    codigo_servicio = serializers.CharField(required=True, allow_blank=True)
    fecha_evento = serializers.DateField(required=False)
