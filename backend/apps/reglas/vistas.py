from django.core.exceptions import PermissionDenied, ValidationError
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.reglas.models import CondicionComercial
from apps.reglas.serializadores import (
    CondicionComercialSerializador,
    EvaluacionEntradaSerializador,
)
from apps.reglas.consultas import obtener_reglas_por_rol
from apps.reglas.servicios import (
    ConflictoReglaError,
    aprobar_condicion,
    crear_condicion_borrador,
    evaluar_tarifa,
    rechazar_condicion,
    revocar_condicion_logica,
)
from apps.usuarios.permisos import (
    EsAsistenteComercial,
    EsComercialAutenticado,
    EsSupervisorComercial,
    TieneLlaveFacturacion,
)


class VistaListaCrearReglas(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [EsAsistenteComercial()]
        return [EsComercialAutenticado()]

    def get(self, request):
        consulta = obtener_reglas_por_rol(request.user, solo_activas=True)
        codigo_sap = request.query_params.get("codigo_sap")
        estado = request.query_params.get("estado")
        if codigo_sap:
            consulta = consulta.filter(cliente_id=codigo_sap.strip())
        if estado:
            consulta = consulta.filter(estado=estado.upper())
        return Response(CondicionComercialSerializador(consulta, many=True).data, status=status.HTTP_200_OK)

    def post(self, request):
        serializador = CondicionComercialSerializador(data=request.data)
        serializador.is_valid(raise_exception=True)
        try:
            regla = crear_condicion_borrador(request.user, serializador.validated_data)
        except ValidationError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except ConflictoReglaError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_409_CONFLICT)
        return Response(CondicionComercialSerializador(regla).data, status=status.HTTP_201_CREATED)


class VistaAprobarRegla(APIView):
    permission_classes = [EsSupervisorComercial]

    def post(self, request, regla_id):
        try:
            regla = aprobar_condicion(regla_id, request.user)
        except PermissionDenied as exc:
            return Response({"error": str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ConflictoReglaError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_409_CONFLICT)
        return Response(CondicionComercialSerializador(regla).data, status=status.HTTP_200_OK)


class VistaRechazarRegla(APIView):
    permission_classes = [EsSupervisorComercial]

    def post(self, request, regla_id):
        observaciones = request.data.get("observaciones", "")
        try:
            regla = rechazar_condicion(regla_id, request.user, observaciones)
        except PermissionDenied as exc:
            return Response({"error": str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except ConflictoReglaError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_409_CONFLICT)
        return Response(CondicionComercialSerializador(regla).data, status=status.HTTP_200_OK)


class VistaRevocarRegla(APIView):
    permission_classes = [EsSupervisorComercial]

    def delete(self, request, regla_id):
        motivo = request.data.get("motivo", "")
        try:
            regla = revocar_condicion_logica(regla_id, request.user, motivo=motivo)
        except PermissionDenied as exc:
            return Response({"error": str(exc)}, status=status.HTTP_403_FORBIDDEN)
        return Response(CondicionComercialSerializador(regla).data, status=status.HTTP_200_OK)


class VistaSimularRegla(APIView):
    permission_classes = [EsComercialAutenticado]

    def post(self, request):
        serializador = EvaluacionEntradaSerializador(data=request.data)
        serializador.is_valid(raise_exception=True)
        datos = serializador.validated_data
        codigo_http, cuerpo = evaluar_tarifa(
            codigo_sap=datos["codigo_sap"],
            codigo_servicio=datos["codigo_servicio"],
            fecha_evento=datos.get("fecha_evento"),
            simular=True,
        )
        return Response(cuerpo, status=codigo_http)


class EvaluarReglaVista(APIView):
    permission_classes = [TieneLlaveFacturacion]

    # endpoint oficial comprometido en cal-08 para facturacion externa
    def post(self, request):
        serializador = EvaluacionEntradaSerializador(data=request.data)
        serializador.is_valid(raise_exception=True)
        datos = serializador.validated_data
        codigo_http, cuerpo = evaluar_tarifa(
            codigo_sap=datos["codigo_sap"],
            codigo_servicio=datos["codigo_servicio"],
            fecha_evento=datos.get("fecha_evento"),
            simular=False,
        )
        return Response(cuerpo, status=codigo_http)
