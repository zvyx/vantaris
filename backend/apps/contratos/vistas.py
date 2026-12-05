from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.contratos.serializadores import ContratoMarcoSerializador
from apps.contratos.servicios import (
    anular_contrato_logico,
    crear_contrato,
    listar_contratos,
    obtener_contrato,
)
from apps.usuarios.permisos import EsAsistenteComercial, EsComercialAutenticado


class VistaListaCrearContratos(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [EsAsistenteComercial()]
        return [EsComercialAutenticado()]

    def get(self, request):
        codigo_sap = request.query_params.get("codigo_sap")
        estado = request.query_params.get("estado")
        contratos = listar_contratos(codigo_sap=codigo_sap, estado=estado)
        return Response(ContratoMarcoSerializador(contratos, many=True).data, status=status.HTTP_200_OK)

    def post(self, request):
        serializador = ContratoMarcoSerializador(data=request.data)
        serializador.is_valid(raise_exception=True)
        contrato = crear_contrato(serializador.validated_data)
        return Response(ContratoMarcoSerializador(contrato).data, status=status.HTTP_201_CREATED)


class VistaDetalleContrato(APIView):
    def get_permissions(self):
        if self.request.method == "DELETE":
            return [EsAsistenteComercial()]
        return [EsComercialAutenticado()]

    def get(self, request, contrato_id):
        contrato = obtener_contrato(contrato_id)
        return Response(ContratoMarcoSerializador(contrato).data, status=status.HTTP_200_OK)

    def delete(self, request, contrato_id):
        contrato = obtener_contrato(contrato_id)
        anular_contrato_logico(contrato)
        return Response(status=status.HTTP_204_NO_CONTENT)
