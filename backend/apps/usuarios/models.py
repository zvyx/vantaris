import hashlib
import secrets
from django.contrib.auth.models import User
from django.db import models
from apps.comun.utilidades import generar_uuid_v7


class RolUsuario(models.TextChoices):
    ASISTENTE = "ASISTENTE", "Asistente Comercial"
    SUPERVISOR = "SUPERVISOR", "Supervisor Comercial"
    ADMINISTRADOR = "ADMINISTRADOR", "Administrador TI"


class PerfilUsuario(models.Model):
    id = models.UUIDField(primary_key=True, default=generar_uuid_v7, editable=False)
    usuario = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name="perfil",
    )
    rol = models.CharField(
        max_length=20,
        choices=RolUsuario.choices,
        default=RolUsuario.ASISTENTE,
    )
    cartera_asignada = models.CharField(max_length=120, blank=True, default="")
    activo_logico = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "perfiles_usuario"
        ordering = ["usuario__username"]

    def __str__(self):
        return f"{self.usuario.username} ({self.rol})"


class CodigoMFA(models.Model):
    id = models.UUIDField(primary_key=True, default=generar_uuid_v7, editable=False)
    usuario = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="codigos_mfa",
    )
    codigo = models.CharField(max_length=6)
    expira_en = models.DateTimeField()
    usado = models.BooleanField(default=False)
    intentos = models.PositiveSmallIntegerField(default=0)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "codigos_mfa"
        ordering = ["-creado_en"]


class TokenRevocado(models.Model):
    id = models.UUIDField(primary_key=True, default=generar_uuid_v7, editable=False)
    jti = models.CharField(max_length=128, unique=True)
    usuario = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="tokens_revocados",
    )
    revocado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "tokens_revocados"


class LlaveApiFacturacion(models.Model):
    id = models.UUIDField(primary_key=True, default=generar_uuid_v7, editable=False)
    nombre = models.CharField(max_length=80)
    prefijo = models.CharField(max_length=12)
    hash_llave = models.CharField(max_length=64, unique=True)
    alcance = models.CharField(max_length=60, default="evaluar_reglas")
    activa = models.BooleanField(default=True)
    expira_en = models.DateTimeField()
    creado_por = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name="llaves_creadas",
    )
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "llaves_api_facturacion"
        ordering = ["-creado_en"]

    @staticmethod
    def calcular_hash(texto_llave):
        return hashlib.sha256(texto_llave.encode("utf-8")).hexdigest()

    @staticmethod
    def generar_llave_plana():
        return f"msc_{secrets.token_urlsafe(24)}"
