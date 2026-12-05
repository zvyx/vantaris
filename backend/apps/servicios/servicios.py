from django.db.models import Q
from django.shortcuts import get_object_or_404
from apps.servicios.models import CatalogoServicio


def listar_servicios(busqueda=None, familia=None, solo_vigentes=True):
    consulta = CatalogoServicio.objects.all()
    if solo_vigentes:
        consulta = consulta.filter(vigente=True)
    if familia:
        consulta = consulta.filter(familia__iexact=familia.strip())
    if busqueda:
        texto = busqueda.strip()
        consulta = consulta.filter(
            Q(codigo_servicio__icontains=texto) | Q(nombre__icontains=texto)
        )
    return consulta


def obtener_servicio_por_codigo(codigo_servicio):
    return get_object_or_404(CatalogoServicio, codigo_servicio=codigo_servicio)


def crear_servicio(datos_validados):
    return CatalogoServicio.objects.create(**datos_validados)
