from django.core.exceptions import ValidationError
from rest_framework import status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.clientes.serializadores import ClienteSAPSerializador
from apps.clientes.servicios import (
    actualizar_estado_cliente,
    crear_cliente,
    desactivar_cliente_logico,
    importar_clientes_y_contratos_csv,
    listar_clientes,
    obtener_cliente_por_sap,
)
from apps.usuarios.permisos import EsAdministradorTI, EsAsistenteComercial, EsComercialAutenticado


class VistaListaCrearClientes(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [EsAsistenteComercial()]
        return [EsComercialAutenticado()]

    def get(self, request):
        busqueda = request.query_params.get("buscar")
        estado = request.query_params.get("estado")
        clientes = listar_clientes(busqueda=busqueda, estado=estado)
        serializador = ClienteSAPSerializador(clientes, many=True)
        return Response(serializador.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializador = ClienteSAPSerializador(data=request.data)
        serializador.is_valid(raise_exception=True)
        cliente = crear_cliente(serializador.validated_data)
        return Response(ClienteSAPSerializador(cliente).data, status=status.HTTP_201_CREATED)


class VistaDetalleCliente(APIView):
    def get_permissions(self):
        if self.request.method in ("PATCH", "DELETE"):
            return [EsAsistenteComercial()]
        return [EsComercialAutenticado()]

    def get(self, request, codigo_sap):
        cliente = obtener_cliente_por_sap(codigo_sap)
        return Response(ClienteSAPSerializador(cliente).data, status=status.HTTP_200_OK)

    def patch(self, request, codigo_sap):
        cliente = obtener_cliente_por_sap(codigo_sap)
        nuevo_estado = request.data.get("estado")
        if nuevo_estado not in ("ACTIVO", "INACTIVO"):
            return Response(
                {"error": "estado invalido, debe ser ACTIVO o INACTIVO"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        cliente = actualizar_estado_cliente(cliente, nuevo_estado)
        return Response(ClienteSAPSerializador(cliente).data, status=status.HTTP_200_OK)

    def delete(self, request, codigo_sap):
        cliente = obtener_cliente_por_sap(codigo_sap)
        desactivar_cliente_logico(cliente)
        return Response(status=status.HTTP_204_NO_CONTENT)


class VistaImportarClientesCSV(APIView):
    permission_classes = [EsAdministradorTI]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        archivo = request.FILES.get("archivo")
        if not archivo:
            return Response({"error": "adjunte un archivo csv en el campo archivo"}, status=status.HTTP_400_BAD_REQUEST)
        if archivo.size > 2 * 1024 * 1024:
            return Response({"error": "el archivo csv no debe superar 2 MB"}, status=status.HTTP_400_BAD_REQUEST)

        crudo = archivo.read()
        try:
            texto = crudo.decode("utf-8-sig")
        except UnicodeDecodeError:
            texto = crudo.decode("latin-1")

        try:
            resumen = importar_clientes_y_contratos_csv(texto)
        except ValidationError as exc:
            detalle = exc.message if hasattr(exc, "message") else str(exc)
            return Response({"error": detalle}, status=status.HTTP_400_BAD_REQUEST)

        return Response(resumen, status=status.HTTP_200_OK)
