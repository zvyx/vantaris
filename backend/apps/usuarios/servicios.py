import secrets
from datetime import timedelta
from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from rest_framework_simplejwt.tokens import RefreshToken
from apps.usuarios.models import (
    CodigoMFA,
    LlaveApiFacturacion,
    PerfilUsuario,
    RolUsuario,
    TokenRevocado,
)


class ErrorServicioCorreoMFA(Exception):
    pass


def emitir_tokens_usuario(usuario):
    refresco = RefreshToken.for_user(usuario)
    rol = usuario.perfil.rol if hasattr(usuario, "perfil") else RolUsuario.ASISTENTE
    refresco["rol"] = rol
    return {
        "access": str(refresco.access_token),
        "refresh": str(refresco),
        "rol": rol,
        "usuario": usuario.username,
    }


def enviar_codigo_mfa_correo(usuario, codigo):
    # trata smtp como servicio externo con timeout controlado
    asunto = "MSC-03 · Codigo de verificacion MFA"
    cuerpo = (
        f"Hola {usuario.username},\n\n"
        f"Tu codigo de verificacion es: {codigo}\n"
        "Tiene vigencia de 5 minutos."
    )
    try:
        send_mail(
            subject=asunto,
            message=cuerpo,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[usuario.email],
            fail_silently=False,
        )
    except Exception as error:
        raise ErrorServicioCorreoMFA(f"falla en servicio smtp externo: {error}")


def iniciar_sesion(nombre_usuario, clave):
    usuario = authenticate(username=nombre_usuario, password=clave)
    if not usuario or not usuario.is_active:
        return None, "credenciales invalidas o usuario inactivo"

    perfil = getattr(usuario, "perfil", None)
    if not perfil or not perfil.activo_logico:
        return None, "perfil de usuario deshabilitado"

    if perfil.rol in (RolUsuario.SUPERVISOR, RolUsuario.ADMINISTRADOR):
        codigo = f"{secrets.randbelow(900000) + 100000}"
        CodigoMFA.objects.create(
            usuario=usuario,
            codigo=codigo,
            expira_en=timezone.now() + timedelta(minutes=5),
        )
        enviar_codigo_mfa_correo(usuario, codigo)
        return {
            "requiere_mfa": True,
            "usuario": usuario.username,
            "detalle": "codigo otp enviado al correo corporativo",
        }, None

    tokens = emitir_tokens_usuario(usuario)
    tokens["requiere_mfa"] = False
    return tokens, None


@transaction.atomic
def verificar_codigo_mfa(nombre_usuario, codigo_ingresado):
    usuario = User.objects.filter(username=nombre_usuario, is_active=True).first()
    if not usuario:
        return None, "usuario no encontrado"

    registro = (
        CodigoMFA.objects.select_for_update()
        .filter(usuario=usuario, usado=False)
        .order_by("-creado_en")
        .first()
    )
    if not registro:
        return None, "no existe codigo mfa pendiente"

    if timezone.now() > registro.expira_en:
        return None, "codigo mfa expirado"

    if registro.intentos >= 3:
        return None, "maximo de intentos mfa superado"

    if registro.codigo != str(codigo_ingresado).strip():
        registro.intentos += 1
        registro.save(update_fields=["intentos"])
        return None, "codigo mfa incorrecto"

    registro.usado = True
    registro.save(update_fields=["usado"])
    tokens = emitir_tokens_usuario(usuario)
    tokens["requiere_mfa"] = False
    return tokens, None


def revocar_token_usuario(usuario, jti):
    TokenRevocado.objects.get_or_create(jti=str(jti), defaults={"usuario": usuario})


@transaction.atomic
def crear_usuario_con_rol(nombre_usuario, correo, clave, rol, cartera=""):
    usuario = User.objects.create_user(
        username=nombre_usuario,
        email=correo,
        password=clave,
    )
    PerfilUsuario.objects.create(
        usuario=usuario,
        rol=rol,
        cartera_asignada=cartera,
    )
    return usuario


@transaction.atomic
def rotar_llave_facturacion(administrador, nombre="Facturacion Core MSC", dias_vigencia=90):
    # desactiva llaves previas con el mismo nombre al rotar
    LlaveApiFacturacion.objects.filter(nombre=nombre, activa=True).update(activa=False)
    llave_plana = LlaveApiFacturacion.generar_llave_plana()
    registro = LlaveApiFacturacion.objects.create(
        nombre=nombre,
        prefijo=llave_plana[:10],
        hash_llave=LlaveApiFacturacion.calcular_hash(llave_plana),
        alcance="evaluar_reglas",
        activa=True,
        expira_en=timezone.now() + timedelta(days=dias_vigencia),
        creado_por=administrador,
    )
    return registro, llave_plana
