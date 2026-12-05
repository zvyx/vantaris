from django.db.models import Q
from django.shortcuts import get_object_or_404
from apps.clientes.models import ClienteSAP


def listar_clientes(busqueda=None, estado=None):
    consulta = ClienteSAP.objects.filter(activo_logico=True)
    if estado:
        consulta = consulta.filter(estado=estado.upper())
    if busqueda:
        texto = busqueda.strip()
        consulta = consulta.filter(
            Q(codigo_sap__icontains=texto)
            | Q(nombre_holding__icontains=texto)
            | Q(razon_social__icontains=texto)
        )
    return consulta


def obtener_cliente_por_sap(codigo_sap):
    return get_object_or_404(ClienteSAP, codigo_sap=codigo_sap, activo_logico=True)


def crear_cliente(datos_validados):
    return ClienteSAP.objects.create(**datos_validados)


def actualizar_estado_cliente(cliente, nuevo_estado):
    cliente.estado = nuevo_estado
    cliente.save(update_fields=["estado", "actualizado_en"])
    return cliente


def desactivar_cliente_logico(cliente):
    # borrado logico para preservar historial comercial
    cliente.activo_logico = False
    cliente.estado = "INACTIVO"
    cliente.save(update_fields=["activo_logico", "estado", "actualizado_en"])
    return cliente
