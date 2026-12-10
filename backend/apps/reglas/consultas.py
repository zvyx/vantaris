from django.db.models import Q
from apps.reglas.models import CondicionComercial
from apps.usuarios.models import RolUsuario
from apps.usuarios.permisos import obtener_rol_usuario


def obtener_reglas_por_rol(usuario, solo_activas=True):
    """Retorna el queryset de condiciones comerciales visible para el rol del usuario."""
    consulta = CondicionComercial.objects.select_related(
        "creado_por",
        "supervisor_asignado",
        "aprobado_por",
    )
    if solo_activas:
        consulta = consulta.filter(activo_logico=True)

    rol = obtener_rol_usuario(usuario)
    if rol == RolUsuario.ASISTENTE:
        return consulta.filter(creado_por=usuario)
    if rol == RolUsuario.SUPERVISOR:
        return consulta.filter(
            Q(supervisor_asignado=usuario)
            | Q(aprobado_por=usuario)
            | Q(supervisor_asignado__isnull=True, aprobado_por__isnull=True)
        )
    return consulta
