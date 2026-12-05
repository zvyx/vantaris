from rest_framework.permissions import BasePermission
from apps.usuarios.models import LlaveApiFacturacion, RolUsuario, TokenRevocado
from django.utils import timezone


def obtener_rol_usuario(usuario):
    if not usuario or not usuario.is_authenticated:
        return None
    perfil = getattr(usuario, "perfil", None)
    if not perfil or not perfil.activo_logico:
        return None
    return perfil.rol


def token_no_revocado(request):
    auth = getattr(request, "auth", None)
    if not auth:
        return True
    jti = auth.get("jti") if hasattr(auth, "get") else None
    if not jti:
        return True
    return not TokenRevocado.objects.filter(jti=str(jti)).exists()


class EsComercialAutenticado(BasePermission):
    message = "se requiere sesion valida y activa"

    def has_permission(self, request, view):
        return bool(
            obtener_rol_usuario(request.user) in (
                RolUsuario.ASISTENTE,
                RolUsuario.SUPERVISOR,
                RolUsuario.ADMINISTRADOR,
            )
            and token_no_revocado(request)
        )


class EsAsistenteComercial(BasePermission):
    message = "solo el asistente comercial o administrador puede ejecutar esta accion"

    def has_permission(self, request, view):
        return bool(
            obtener_rol_usuario(request.user) in (RolUsuario.ASISTENTE, RolUsuario.ADMINISTRADOR)
            and token_no_revocado(request)
        )


class EsSupervisorComercial(BasePermission):
    message = "solo el supervisor comercial puede aprobar o rechazar condiciones"

    def has_permission(self, request, view):
        return bool(
            obtener_rol_usuario(request.user) == RolUsuario.SUPERVISOR
            and token_no_revocado(request)
        )


class EsAdministradorTI(BasePermission):
    message = "solo el administrador ti puede gestionar usuarios, roles y llaves api"

    def has_permission(self, request, view):
        return bool(
            obtener_rol_usuario(request.user) == RolUsuario.ADMINISTRADOR
            and token_no_revocado(request)
        )


class TieneLlaveFacturacion(BasePermission):
    message = "llave api de facturacion invalida, expirada o ausente"

    def has_permission(self, request, view):
        llave_plana = request.headers.get("X-API-Key", "").strip()
        if not llave_plana:
            return False
        hash_recibido = LlaveApiFacturacion.calcular_hash(llave_plana)
        ahora = timezone.now()
        return LlaveApiFacturacion.objects.filter(
            hash_llave=hash_recibido,
            activa=True,
            expira_en__gt=ahora,
        ).exists()
