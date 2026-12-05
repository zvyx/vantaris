from django.shortcuts import get_object_or_404
from apps.contratos.models import ContratoMarco


def listar_contratos(codigo_sap=None, estado=None):
    consulta = ContratoMarco.objects.select_related("cliente").filter(activo_logico=True)
    if codigo_sap:
        consulta = consulta.filter(cliente_id=codigo_sap.strip())
    if estado:
        consulta = consulta.filter(estado=estado.upper())
    return consulta


def obtener_contrato(contrato_id):
    return get_object_or_404(ContratoMarco, id=contrato_id, activo_logico=True)


def crear_contrato(datos_validados):
    return ContratoMarco.objects.create(**datos_validados)


def anular_contrato_logico(contrato):
    # borrado logico para mantener trazabilidad del contrato
    contrato.activo_logico = False
    contrato.estado = "ANULADO"
    contrato.save(update_fields=["activo_logico", "estado"])
    return contrato
