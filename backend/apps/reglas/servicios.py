import re
import time
from decimal import Decimal, ROUND_HALF_UP
from django.core.exceptions import PermissionDenied, ValidationError
from django.db import transaction
from django.db.models import F
from django.shortcuts import get_object_or_404
from django.utils import timezone
from apps.auditoria.models import AccionAuditoria
from apps.auditoria.mongo_repositorio import registrar_consumo_asincrono
from apps.auditoria.vistas import registrar_evento_ciclo_vida
from apps.clientes.models import ClienteSAP
from apps.comun.utilidades import generar_uuid_v7
from apps.reglas.models import CondicionComercial, EstadoRegla, ModalidadRegla
from apps.servicios.models import CatalogoServicio


class ConflictoReglaError(Exception):
    pass


def _validar_supervisor_asignado(regla, supervisor, mensaje):
    if regla.supervisor_asignado_id and regla.supervisor_asignado_id != supervisor.id:
        raise PermissionDenied(mensaje)


def generar_resumen_regla(regla):
    return {
        "id": str(regla.id),
        "codigo_sap": regla.cliente_id,
        "codigo_servicio": regla.servicio_id,
        "familia_servicio": regla.familia_servicio,
        "modalidad": regla.modalidad,
        "valor_descuento": str(regla.valor_descuento) if regla.valor_descuento is not None else None,
        "cuota_limite": regla.cuota_limite,
        "cuota_consumida": regla.cuota_consumida,
        "vigencia_desde": regla.vigencia_desde.isoformat(),
        "vigencia_termino": regla.vigencia_termino.isoformat(),
        "supervisor_asignado": regla.supervisor_asignado.username if regla.supervisor_asignado else None,
        "estado": regla.estado,
        "activo_logico": regla.activo_logico,
    }


def existe_traslape_vigencia(
    cliente_id,
    servicio_id,
    familia_servicio,
    desde,
    termino,
    excluir_id=None,
    estados=None,
):
    estados_consulta = estados or (EstadoRegla.APROBADA,)
    consulta = CondicionComercial.objects.filter(
        cliente_id=cliente_id,
        servicio_id=servicio_id,
        familia_servicio=familia_servicio,
        estado__in=estados_consulta,
        activo_logico=True,
        vigencia_desde__lte=termino,
        vigencia_termino__gte=desde,
    )
    if excluir_id:
        consulta = consulta.exclude(id=excluir_id)
    return consulta.exists()


@transaction.atomic
def crear_condicion_borrador(usuario, datos_validados):
    contrato = datos_validados["contrato"]
    cliente = datos_validados["cliente"]
    if contrato.cliente_id != cliente.codigo_sap:
        raise ValidationError("el contrato seleccionado no pertenece al cliente sap")

    supervisor_asignado = datos_validados.get("supervisor_asignado")
    if supervisor_asignado and supervisor_asignado.id == usuario.id:
        raise ValidationError("principio de 4 ojos: no puede asignarse a si mismo como supervisor")

    servicio = datos_validados.get("servicio")
    familia = datos_validados.get("familia_servicio", "")
    codigo_servicio = servicio.codigo_servicio if servicio else None
    desde = datos_validados["vigencia_desde"]
    termino = datos_validados["vigencia_termino"]

    if existe_traslape_vigencia(cliente.codigo_sap, codigo_servicio, familia, desde, termino):
        raise ConflictoReglaError("ya existe una regla aprobada vigente que se traslapa en fechas")

    if existe_traslape_vigencia(
        cliente.codigo_sap,
        codigo_servicio,
        familia,
        desde,
        termino,
        estados=(EstadoRegla.BORRADOR,),
    ):
        raise ConflictoReglaError(
            "ya existe una condicion pendiente de revision (duplicada o traslapada) para este cliente, alcance y fechas"
        )

    regla = CondicionComercial.objects.create(
        **datos_validados,
        estado=EstadoRegla.BORRADOR,
        creado_por=usuario,
    )
    registrar_evento_ciclo_vida(
        regla_id=regla.id,
        codigo_sap=regla.cliente_id,
        accion=AccionAuditoria.CREACION,
        usuario=usuario,
        valor_nuevo=generar_resumen_regla(regla),
    )
    return regla


@transaction.atomic
def aprobar_condicion(regla_id, supervisor):
    # bloquea fila para evitar aprobacion simultanea de dos supervisores
    regla = get_object_or_404(
        CondicionComercial.objects.select_for_update(),
        id=regla_id,
        activo_logico=True,
    )
    if regla.estado != EstadoRegla.BORRADOR:
        raise ConflictoReglaError("la regla ya fue procesada y no esta en borrador")

    if regla.creado_por_id == supervisor.id:
        raise PermissionDenied("principio de 4 ojos: el creador no puede aprobar su propia regla")

    _validar_supervisor_asignado(
        regla,
        supervisor,
        "esta condicion fue asignada a otro supervisor para su aprobacion",
    )

    if existe_traslape_vigencia(
        regla.cliente_id,
        regla.servicio_id,
        regla.familia_servicio,
        regla.vigencia_desde,
        regla.vigencia_termino,
        excluir_id=regla.id,
    ):
        raise ConflictoReglaError("existe otra regla vigente aprobada para el mismo cliente y alcance")

    antes = generar_resumen_regla(regla)
    regla.estado = EstadoRegla.APROBADA
    regla.aprobado_por = supervisor
    regla.save(update_fields=["estado", "aprobado_por", "actualizado_en"])

    registrar_evento_ciclo_vida(
        regla_id=regla.id,
        codigo_sap=regla.cliente_id,
        accion=AccionAuditoria.APROBACION,
        usuario=supervisor,
        valor_anterior=antes,
        valor_nuevo=generar_resumen_regla(regla),
    )
    return regla


@transaction.atomic
def rechazar_condicion(regla_id, supervisor, observaciones):
    texto_obs = str(observaciones or "").strip()
    if not texto_obs:
        raise ValidationError("el rechazo exige indicar observaciones obligatorias")

    regla = get_object_or_404(
        CondicionComercial.objects.select_for_update(),
        id=regla_id,
        activo_logico=True,
    )
    if regla.estado != EstadoRegla.BORRADOR:
        raise ConflictoReglaError("solo se pueden rechazar reglas en estado borrador")

    _validar_supervisor_asignado(
        regla,
        supervisor,
        "esta condicion fue asignada a otro supervisor para su revision",
    )

    antes = generar_resumen_regla(regla)
    regla.estado = EstadoRegla.RECHAZADA
    regla.aprobado_por = supervisor
    regla.observacion_rechazo = texto_obs
    regla.save(update_fields=["estado", "aprobado_por", "observacion_rechazo", "actualizado_en"])

    registrar_evento_ciclo_vida(
        regla_id=regla.id,
        codigo_sap=regla.cliente_id,
        accion=AccionAuditoria.RECHAZO,
        usuario=supervisor,
        observaciones=texto_obs,
        valor_anterior=antes,
        valor_nuevo=generar_resumen_regla(regla),
    )
    return regla


@transaction.atomic
def revocar_condicion_logica(regla_id, usuario, motivo=""):
    regla = get_object_or_404(
        CondicionComercial.objects.select_for_update(),
        id=regla_id,
        activo_logico=True,
    )
    _validar_supervisor_asignado(
        regla,
        usuario,
        "esta condicion pertenece a otro supervisor asignado",
    )
    antes = generar_resumen_regla(regla)
    regla.estado = EstadoRegla.REVOCADA
    regla.activo_logico = False
    regla.save(update_fields=["estado", "activo_logico", "actualizado_en"])

    registrar_evento_ciclo_vida(
        regla_id=regla.id,
        codigo_sap=regla.cliente_id,
        accion=AccionAuditoria.BAJA_LOGICA,
        usuario=usuario,
        observaciones=motivo or "baja logica de regla",
        valor_anterior=antes,
        valor_nuevo=generar_resumen_regla(regla),
    )
    return regla


def calcular_nivel_precedencia(regla, servicio):
    if regla.servicio_id == servicio.codigo_servicio:
        return 1, "ESPECIFICO_SERVICIO"
    if regla.servicio_id is None and regla.familia_servicio == servicio.familia:
        return 2, "FAMILIA_SERVICIO"
    if regla.servicio_id is None and regla.familia_servicio == "":
        return 3, "GLOBAL_CLIENTE"
    return None, None


def evaluar_tarifa(codigo_sap, codigo_servicio, fecha_evento=None, simular=False, sistema_consumidor="FACTURACION_CORE_API"):
    inicio_ns = time.perf_counter_ns()
    sap_limpio = str(codigo_sap or "").strip()
    servicio_limpio = str(codigo_servicio or "").strip()

    if not re.fullmatch(r"\d{10}", sap_limpio):
        return 400, {
            "error": "CODIGO_SAP_INVALIDO",
            "mensaje": "el codigo sap debe tener exactamente 10 digitos numericos",
        }

    cliente = ClienteSAP.objects.filter(codigo_sap=sap_limpio).first()
    if not cliente:
        return 404, {
            "error": "CLIENTE_NO_ENCONTRADO",
            "codigo_sap": sap_limpio,
            "mensaje": "cliente no registrado en maestro sap",
        }

    if not cliente.activo_logico or cliente.estado != "ACTIVO":
        return 422, {
            "error": "CLIENTE_INACTIVO",
            "codigo_sap": sap_limpio,
            "mensaje": "cliente inactivo o bloqueado comercialmente",
        }

    servicio = CatalogoServicio.objects.filter(codigo_servicio=servicio_limpio, vigente=True).first()
    if not servicio:
        return 400, {
            "error": "SERVICIO_FUERA_CATALOGO",
            "codigo_servicio": servicio_limpio,
            "mensaje": "servicio inexistente o no vigente en catalogo",
        }

    fecha_ref = fecha_evento or timezone.localdate()

    with transaction.atomic():
        reglas_vigentes = list(
            CondicionComercial.objects.filter(
                cliente=cliente,
                estado=EstadoRegla.APROBADA,
                activo_logico=True,
                vigencia_desde__lte=fecha_ref,
                vigencia_termino__gte=fecha_ref,
            ).order_by("-actualizado_en", "-creado_en")
        )

        candidatas = []
        for regla in reglas_vigentes:
            prioridad, nombre_nivel = calcular_nivel_precedencia(regla, servicio)
            if prioridad is not None:
                candidatas.append((prioridad, nombre_nivel, regla))

        if not candidatas:
            resultado = {
                "aplicada": False,
                "motivo": "SIN_REGLA_VIGENTE",
                "codigo_sap": sap_limpio,
                "codigo_servicio": servicio.codigo_servicio,
                "tarifa_base_usd": float(servicio.tarifa_base_usd),
                "descuento_pct": 0.0,
                "tarifa_final_usd": float(servicio.tarifa_base_usd),
            }
            _despachar_log(simular, inicio_ns, sap_limpio, servicio.codigo_servicio, sistema_consumidor, resultado, 200)
            return 200, resultado

        # menor numero de prioridad gana; desempate por fecha de aprobacion mas reciente
        candidatas.sort(key=lambda item: (item[0], -item[2].actualizado_en.timestamp()))
        _, nivel_ganador, regla_ganadora = candidatas[0]

        tarifa_base = servicio.tarifa_base_usd
        cuota_evento_actual = None

        if regla_ganadora.modalidad == ModalidadRegla.CUOTA_CANTIDAD:
            # bloqueo de fila para evitar doble consumo de cuota en llamadas simultaneas
            regla_bloqueada = CondicionComercial.objects.select_for_update().get(id=regla_ganadora.id)
            if regla_bloqueada.cuota_consumida >= regla_bloqueada.cuota_limite:
                resultado = {
                    "aplicada": False,
                    "motivo": "CUOTA_AGOTADA",
                    "regla_id": str(regla_bloqueada.id),
                    "codigo_sap": sap_limpio,
                    "codigo_servicio": servicio.codigo_servicio,
                    "tarifa_base_usd": float(tarifa_base),
                    "descuento_pct": 0.0,
                    "tarifa_final_usd": float(tarifa_base),
                }
                _despachar_log(simular, inicio_ns, sap_limpio, servicio.codigo_servicio, sistema_consumidor, resultado, 200)
                return 200, resultado

            cuota_evento_actual = regla_bloqueada.cuota_consumida + 1
            if not simular:
                CondicionComercial.objects.filter(id=regla_bloqueada.id).update(
                    cuota_consumida=F("cuota_consumida") + 1
                )
            descuento_pct = Decimal("100.00")
            tarifa_final = Decimal("0.00")
            regla_ganadora = regla_bloqueada

        elif regla_ganadora.modalidad == ModalidadRegla.FREE_100:
            descuento_pct = Decimal("100.00")
            tarifa_final = Decimal("0.00")
        else:
            descuento_pct = regla_ganadora.valor_descuento or Decimal("0.00")
            factor = Decimal("1.00") - (descuento_pct / Decimal("100.00"))
            tarifa_final = (tarifa_base * factor).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        resultado = {
            "aplicada": True,
            "regla_id": str(regla_ganadora.id),
            "nivel_precedencia": nivel_ganador,
            "modalidad": regla_ganadora.modalidad,
            "codigo_sap": sap_limpio,
            "codigo_servicio": servicio.codigo_servicio,
            "tarifa_base_usd": float(tarifa_base),
            "descuento_pct": float(descuento_pct),
            "tarifa_final_usd": float(tarifa_final),
        }
        if cuota_evento_actual is not None:
            resultado["cuota_evento_actual"] = cuota_evento_actual
            resultado["cuota_limite"] = regla_ganadora.cuota_limite

    _despachar_log(simular, inicio_ns, sap_limpio, servicio.codigo_servicio, sistema_consumidor, resultado, 200)
    return 200, resultado


def _despachar_log(simular, inicio_ns, codigo_sap, codigo_servicio, consumidor, resultado, codigo_http):
    if simular:
        return
    duracion_ms = round((time.perf_counter_ns() - inicio_ns) / 1_000_000, 2)
    documento = {
        "transaccion_id": str(generar_uuid_v7()),
        "sistema_consumidor": consumidor,
        "entrada": {
            "codigo_sap": codigo_sap,
            "codigo_servicio": codigo_servicio,
        },
        "evaluacion": resultado,
        "tiempo_ms": duracion_ms,
        "estado_http": codigo_http,
    }
    registrar_consumo_asincrono(documento)
