from django.contrib.auth.models import User
from rest_framework import serializers
from apps.usuarios.models import LlaveApiFacturacion, PerfilUsuario, RolUsuario


class IngresoSerializador(serializers.Serializer):
    usuario = serializers.CharField(max_length=150)
    clave = serializers.CharField(write_only=True)


class VerificacionMFASerializador(serializers.Serializer):
    usuario = serializers.CharField(max_length=150)
    codigo = serializers.CharField(min_length=6, max_length=6)


class CrearUsuarioSerializador(serializers.Serializer):
    usuario = serializers.CharField(max_length=150)
    correo = serializers.EmailField()
    clave = serializers.CharField(min_length=8, write_only=True, required=False, default="Password1.")
    rol = serializers.ChoiceField(choices=RolUsuario.choices)
    cartera_asignada = serializers.CharField(max_length=120, required=False, default="")

    def validate_usuario(self, valor):
        if User.objects.filter(username=valor).exists():
            raise serializers.ValidationError("el nombre de usuario ya existe")
        return valor


class PerfilUsuarioSerializador(serializers.ModelSerializer):
    usuario = serializers.CharField(source="usuario.username", read_only=True)
    correo = serializers.EmailField(source="usuario.email", read_only=True)
    usuario_id = serializers.IntegerField(source="usuario.id", read_only=True)

    class Meta:
        model = PerfilUsuario
        fields = [
            "id",
            "usuario_id",
            "usuario",
            "correo",
            "rol",
            "cartera_asignada",
            "activo_logico",
            "creado_en",
        ]


class LlaveApiSerializador(serializers.ModelSerializer):
    class Meta:
        model = LlaveApiFacturacion
        fields = ["id", "nombre", "prefijo", "alcance", "activa", "expira_en", "creado_en"]
