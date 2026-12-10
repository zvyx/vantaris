import csv
import io
from datetime import date
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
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

    filas_validadas = []
    saps_involucrados = set()
    contratos_involucrados = set()

    for indice, fila_cruda in enumerate(lector, start=2):
        if indice > 2001:
            resumen["errores"].append({"fila": indice, "error": "limite maximo de 2000 filas excedido"})
            break

        fila = {str(k).strip().lower(): str(v or "").strip() for k, v in fila_cruda.items() if k}
        try:
            sap = validar_codigo_sap(fila.get("codigo_sap", ""))
            holding = fila.get("nombre_holding", "")
            razon = fila.get("razon_social", "")
            if not holding or not razon:
                raise ValidationError("nombre_holding y razon_social son obligatorios")
            rut = validar_rut(fila.get("rut", ""))
            estado_cli = (fila.get("estado_cliente") or EstadoCliente.ACTIVO).upper()
            if estado_cli not in EstadoCliente.values:
                raise ValidationError("estado_cliente debe ser ACTIVO o INACTIVO")

            num_contrato = fila.get("numero_contrato", "")[:40]
            datos_contrato = None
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

                datos_contrato = {
                    "numero_contrato": num_contrato,
                    "fecha_inicio": desde,
                    "fecha_termino": termino,
                    "estado": estado_ctr,
                }
                contratos_involucrados.add(num_contrato)

            saps_involucrados.add(sap)
            filas_validadas.append(
                (
                    indice,
                    {
                        "codigo_sap": sap,
                        "nombre_holding": holding[:120],
                        "razon_social": razon[:150],
                        "rut": rut,
                        "estado": estado_cli,
                    },
                    datos_contrato,
                )
            )
        except (ValidationError, ValueError) as exc:
            detalle = exc.message if isinstance(exc, ValidationError) and hasattr(exc, "message") else str(exc)
            resumen["errores"].append({"fila": indice, "error": detalle})

    if not filas_validadas:
        return resumen

    clientes_existentes = ClienteSAP.objects.in_bulk(list(saps_involucrados))
    contratos_existentes = (
        {
            c.numero_contrato: c
            for c in ContratoMarco.objects.filter(numero_contrato__in=list(contratos_involucrados))
        }
        if contratos_involucrados
        else {}
    )

    ahora = timezone.now()
    clientes_crear = {}
    clientes_actualizar = {}
    contratos_crear = {}
    contratos_actualizar = {}

    for indice, datos_cli, datos_ctr in filas_validadas:
        sap = datos_cli["codigo_sap"]
        if datos_ctr:
            num_ctr = datos_ctr["numero_contrato"]
            existente_ctr = contratos_existentes.get(num_ctr) or contratos_crear.get(num_ctr)
            if existente_ctr and existente_ctr.cliente_id != sap:
                resumen["errores"].append(
                    {
                        "fila": indice,
                        "error": f"el contrato {num_ctr} ya pertenece a otro codigo sap ({existente_ctr.cliente_id})",
                    }
                )
                continue

        if sap in clientes_existentes:
            cli_obj = clientes_existentes[sap]
            cli_obj.nombre_holding = datos_cli["nombre_holding"]
            cli_obj.razon_social = datos_cli["razon_social"]
            cli_obj.rut = datos_cli["rut"]
            cli_obj.estado = datos_cli["estado"]
            cli_obj.activo_logico = True
            cli_obj.actualizado_en = ahora
            clientes_actualizar[sap] = cli_obj
            resumen["clientes_actualizados"] += 1
        elif sap in clientes_crear:
            cli_obj = clientes_crear[sap]
            cli_obj.nombre_holding = datos_cli["nombre_holding"]
            cli_obj.razon_social = datos_cli["razon_social"]
            cli_obj.rut = datos_cli["rut"]
            cli_obj.estado = datos_cli["estado"]
            resumen["clientes_actualizados"] += 1
        else:
            cli_obj = ClienteSAP(
                codigo_sap=sap,
                nombre_holding=datos_cli["nombre_holding"],
                razon_social=datos_cli["razon_social"],
                rut=datos_cli["rut"],
                estado=datos_cli["estado"],
                activo_logico=True,
            )
            clientes_crear[sap] = cli_obj
            resumen["clientes_creados"] += 1

        if datos_ctr:
            num_ctr = datos_ctr["numero_contrato"]
            if num_ctr in contratos_existentes:
                ctr_obj = contratos_existentes[num_ctr]
                ctr_obj.cliente_id = sap
                ctr_obj.fecha_inicio = datos_ctr["fecha_inicio"]
                ctr_obj.fecha_termino = datos_ctr["fecha_termino"]
                ctr_obj.estado = datos_ctr["estado"]
                ctr_obj.activo_logico = True
                contratos_actualizar[num_ctr] = ctr_obj
                resumen["contratos_actualizados"] += 1
            elif num_ctr in contratos_crear:
                ctr_obj = contratos_crear[num_ctr]
                ctr_obj.fecha_inicio = datos_ctr["fecha_inicio"]
                ctr_obj.fecha_termino = datos_ctr["fecha_termino"]
                ctr_obj.estado = datos_ctr["estado"]
                resumen["contratos_actualizados"] += 1
            else:
                contratos_crear[num_ctr] = ContratoMarco(
                    cliente_id=sap,
                    numero_contrato=num_ctr,
                    fecha_inicio=datos_ctr["fecha_inicio"],
                    fecha_termino=datos_ctr["fecha_termino"],
                    estado=datos_ctr["estado"],
                    activo_logico=True,
                )
                resumen["contratos_creados"] += 1

    with transaction.atomic():
        if clientes_crear:
            ClienteSAP.objects.bulk_create(list(clientes_crear.values()), batch_size=200)
        if clientes_actualizar:
            ClienteSAP.objects.bulk_update(
                list(clientes_actualizar.values()),
                ["nombre_holding", "razon_social", "rut", "estado", "activo_logico", "actualizado_en"],
                batch_size=200,
            )
        if contratos_crear:
            ContratoMarco.objects.bulk_create(list(contratos_crear.values()), batch_size=200)
        if contratos_actualizar:
            ContratoMarco.objects.bulk_update(
                list(contratos_actualizar.values()),
                ["cliente_id", "fecha_inicio", "fecha_termino", "estado", "activo_logico"],
                batch_size=200,
            )

    return resumen
