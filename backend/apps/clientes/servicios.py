import csv
import io
from datetime import date
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from apps.clientes.models import ClienteSAP, EstadoCliente
from apps.comun.utilidades import validar_codigo_sap, validar_rut
from apps.contratos.models import ContratoMarco, EstadoContrato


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


def _detectar_delimitador_csv(cabecera):
    if ";" in cabecera and "," not in cabecera:
        return ";"
    if cabecera.count(";") > cabecera.count(","):
        return ";"
    return ","


def importar_clientes_y_contratos_csv(contenido_texto):
    """Carga masiva idempotente de clientes SAP y sus contratos marco desde texto CSV."""
    texto = (contenido_texto or "").lstrip("\ufeff").strip()
    if not texto:
        raise ValidationError("el archivo csv esta vacio")

    primera_linea = texto.splitlines()[0]
    delimitador = _detectar_delimitador_csv(primera_linea)
    lector = csv.DictReader(io.StringIO(texto), delimiter=delimitador)
    if not lector.fieldnames:
        raise ValidationError("el archivo csv no contiene encabezados validos")

    columnas = {c.strip().lower() for c in lector.fieldnames if c}
    requeridas = {"codigo_sap", "nombre_holding", "razon_social", "rut"}
    faltantes = sorted(requeridas - columnas)
    if faltantes:
        raise ValidationError(f"faltan columnas obligatorias en el csv: {', '.join(faltantes)}")

    resumen = {
        "clientes_creados": 0,
        "clientes_actualizados": 0,
        "contratos_creados": 0,
        "contratos_actualizados": 0,
        "errores": [],
    }

    for indice, fila_cruda in enumerate(lector, start=2):
        if indice > 2001:
            resumen["errores"].append({"fila": indice, "error": "limite maximo de 2000 filas excedido"})
            break

        fila = {str(k).strip().lower(): str(v or "").strip() for k, v in fila_cruda.items() if k}
        try:
            with transaction.atomic():
                sap = validar_codigo_sap(fila.get("codigo_sap", ""))
                holding = fila.get("nombre_holding", "")
                razon = fila.get("razon_social", "")
                if not holding or not razon:
                    raise ValidationError("nombre_holding y razon_social son obligatorios")
                rut = validar_rut(fila.get("rut", ""))
                estado_cli = (fila.get("estado_cliente") or EstadoCliente.ACTIVO).upper()
                if estado_cli not in EstadoCliente.values:
                    raise ValidationError("estado_cliente debe ser ACTIVO o INACTIVO")

                cliente_obj, creado_cli = ClienteSAP.objects.update_or_create(
                    codigo_sap=sap,
                    defaults={
                        "nombre_holding": holding[:120],
                        "razon_social": razon[:150],
                        "rut": rut,
                        "estado": estado_cli,
                        "activo_logico": True,
                    },
                )
                if creado_cli:
                    resumen["clientes_creados"] += 1
                else:
                    resumen["clientes_actualizados"] += 1

                num_contrato = fila.get("numero_contrato", "")
                if num_contrato:
                    desde_txt = fila.get("fecha_inicio", "")
                    termino_txt = fila.get("fecha_termino", "")
                    if not desde_txt or not termino_txt:
                        raise ValidationError("fecha_inicio y fecha_termino son obligatorias con numero_contrato")
                    desde = date.fromisoformat(desde_txt)
                    termino = date.fromisoformat(termino_txt)
                    if termino < desde:
                        raise ValidationError("fecha_termino no puede ser menor a fecha_inicio")

                    estado_ctr = (fila.get("estado_contrato") or EstadoContrato.VIGENTE).upper()
                    if estado_ctr not in EstadoContrato.values:
                        raise ValidationError("estado_contrato debe ser VIGENTE, VENCIDO o ANULADO")

                    existente = ContratoMarco.objects.filter(numero_contrato=num_contrato).first()
                    if existente and existente.cliente_id != cliente_obj.codigo_sap:
                        raise ValidationError(
                            f"el contrato {num_contrato} ya pertenece a otro codigo sap ({existente.cliente_id})"
                        )

                    _, creado_ctr = ContratoMarco.objects.update_or_create(
                        numero_contrato=num_contrato[:40],
                        defaults={
                            "cliente": cliente_obj,
                            "fecha_inicio": desde,
                            "fecha_termino": termino,
                            "estado": estado_ctr,
                            "activo_logico": True,
                        },
                    )
                    if creado_ctr:
                        resumen["contratos_creados"] += 1
                    else:
                        resumen["contratos_actualizados"] += 1
        except (ValidationError, ValueError) as exc:
            detalle = exc.message if isinstance(exc, ValidationError) and hasattr(exc, "message") else str(exc)
            resumen["errores"].append({"fila": indice, "error": detalle})

    return resumen
