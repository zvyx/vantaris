from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.servicios.serializadores import CatalogoServicioSerializador
from apps.servicios.servicios import (
    crear_servicio,
    listar_servicios,
    obtener_servicio_por_codigo,
)
from apps.usuarios.permisos import EsAdministradorTI, EsComercialAutenticado


class PaginacionServicios(PageNumberPagination):
    page_size = 50
    page_size_query_param = "limite"
    max_page_size = 500


class VistaListaCrearServicios(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [EsAdministradorTI()]
        return [EsComercialAutenticado()]

    def get(self, request):
        busqueda = request.query_params.get("buscar")
        familia = request.query_params.get("familia")
        servicios = listar_servicios(busqueda=busqueda, familia=familia)
        paginador = PaginacionServicios()
        pagina = paginador.paginate_queryset(servicios, request)
        serializador = CatalogoServicioSerializador(pagina, many=True)
        return paginador.get_paginated_response(serializador.data)

    def post(self, request):
        serializador = CatalogoServicioSerializador(data=request.data)
        serializador.is_valid(raise_exception=True)
        servicio = crear_servicio(serializador.validated_data)
        return Response(CatalogoServicioSerializador(servicio).data, status=status.HTTP_201_CREATED)


class VistaDetalleServicio(APIView):
    permission_classes = [EsComercialAutenticado]

    def get(self, request, codigo_servicio):
        servicio = obtener_servicio_por_codigo(codigo_servicio)
        return Response(CatalogoServicioSerializador(servicio).data, status=status.HTTP_200_OK)
