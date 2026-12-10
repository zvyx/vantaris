import csv
from django.db.models import Q
from django.http import HttpResponse
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.auditoria.models import AuditoriaCicloVida, RegistroExportacion
from apps.auditoria.mongo_repositorio import consultar_logs_consumo
from apps.auditoria.serializadores import AuditoriaCicloVidaSerializador
from apps.reglas.consultas import obtener_reglas_por_rol
from apps.usuarios.models import RolUsuario
from apps.usuarios.permisos import EsComercialAutenticado, obtener_rol_usuario


def registrar_evento_ciclo_vida(regla_id, codigo_sap, accion, usuario, valor_nuevo, valor_anterior=None, observaciones=""):
    return AuditoriaCicloVida.objects.create(
        regla_id=regla_id,
        codigo_sap=codigo_sap,
        accion=accion,
        usuario=usuario,
        observaciones=observaciones,
        valor_anterior=valor_anterior,
        valor_nuevo=valor_nuevo,
    )


def _filtrar_auditoria_por_rol(usuario, codigo_sap="", regla_id=""):
    """Restringe los eventos de auditoria al alcance permitido por rol."""
    consulta = AuditoriaCicloVida.objects.select_related("usuario").all()
    rol = obtener_rol_usuario(usuario)
    if rol in (RolUsuario.ASISTENTE, RolUsuario.SUPERVISOR):
        reglas_ids = obtener_reglas_por_rol(usuario, solo_activas=False).values_list("id", flat=True)
        consulta = consulta.filter(Q(regla_id__in=reglas_ids) | Q(usuario=usuario))
    if regla_id:
        consulta = consulta.filter(regla_id=regla_id)
    if codigo_sap:
        consulta = consulta.filter(codigo_sap=codigo_sap.strip())
    return consulta


class VistaAuditoriaCicloVida(APIView):
    permission_classes = [EsComercialAutenticado]

    def get(self, request):
        regla_id = request.query_params.get("regla_id", "")
        codigo_sap = request.query_params.get("codigo_sap", "")
        consulta = _filtrar_auditoria_por_rol(
            request.user,
            codigo_sap=codigo_sap,
            regla_id=regla_id,
        )
        return Response(
            AuditoriaCicloVidaSerializador(consulta[:100], many=True).data,
            status=status.HTTP_200_OK,
        )


class VistaLogsConsumo(APIView):
    permission_classes = [EsComercialAutenticado]

    def get(self, request):
        codigo_sap = request.query_params.get("codigo_sap")
        rol = obtener_rol_usuario(request.user)
        if rol == RolUsuario.ASISTENTE and request.user.perfil.cartera_asignada:
            codigo_sap = request.user.perfil.cartera_asignada
        datos = consultar_logs_consumo(codigo_sap=codigo_sap, limite=50)
        return Response(datos, status=status.HTTP_200_OK)


class VistaExportarAuditoriaCSV(APIView):
    permission_classes = [EsComercialAutenticado]

    def get(self, request):
        rol = obtener_rol_usuario(request.user)
        codigo_sap = request.query_params.get("codigo_sap", "").strip()
        cartera = request.user.perfil.cartera_asignada.strip()

        # bloquea exportacion de otros clientes para asistentes con cartera restringida
        if rol == RolUsuario.ASISTENTE:
            if not cartera or (codigo_sap and codigo_sap != cartera):
                return Response(
                    {"error": "no autorizado para exportar datos fuera de su cartera"},
                    status=status.HTTP_403_FORBIDDEN,
                )
            consulta = AuditoriaCicloVida.objects.select_related("usuario").filter(codigo_sap=cartera)
            codigo_sap = cartera
        else:
            consulta = _filtrar_auditoria_por_rol(request.user, codigo_sap=codigo_sap)

        filas = list(consulta[:500])
        RegistroExportacion.objects.create(
            usuario=request.user,
            filtro_codigo_sap=codigo_sap,
            cantidad_filas=len(filas),
        )

        respuesta = HttpResponse(content_type="text/csv")
        respuesta["Content-Disposition"] = 'attachment; filename="auditoria_msc03.csv"'
        escritor = csv.writer(respuesta)
        escritor.writerow(["fecha", "codigo_sap", "regla_id", "accion", "usuario", "observaciones"])
        for evento in filas:
            escritor.writerow([
                evento.creado_en.isoformat(),
                evento.codigo_sap,
                str(evento.regla_id),
                evento.accion,
                evento.usuario.username,
                evento.observaciones,
            ])
        return respuesta
