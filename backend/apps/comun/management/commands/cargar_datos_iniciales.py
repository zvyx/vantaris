import os
from datetime import date, timedelta
from decimal import Decimal
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from apps.clientes.models import ClienteSAP
from apps.contratos.models import ContratoMarco
from apps.reglas.models import CondicionComercial, EstadoRegla, ModalidadRegla
from apps.servicios.models import CatalogoServicio
from apps.usuarios.models import LlaveApiFacturacion, PerfilUsuario, RolUsuario


class Command(BaseCommand):
    help = "carga los 400 servicios genericos, clientes sap y contratos iniciales"

    # ejecuta carga idempotente dentro de una transaccion
    @transaction.atomic
    def handle(self, *args, **options):
        familias = ["Familia 1", "Familia 2", "Familia 3", "Familia 4", "Familia 5"]
        servicios_nuevos = []
        for numero in range(1, 401):
            codigo = f"SERV-{numero:03d}"
            if not CatalogoServicio.objects.filter(codigo_servicio=codigo).exists():
                tarifa = Decimal("50.00") + Decimal(numero % 10) * Decimal("15.00")
                servicios_nuevos.append(
                    CatalogoServicio(
                        codigo_servicio=codigo,
                        nombre=f"Servicio {numero}",
                        familia=familias[(numero - 1) % len(familias)],
                        tarifa_base_usd=tarifa,
                        vigente=True,
                    )
                )
        if servicios_nuevos:
            CatalogoServicio.objects.bulk_create(servicios_nuevos)

        clientes_base = [
            {
                "codigo_sap": "0001004589",
                "nombre_holding": "Celulosa Arauco",
                "razon_social": "Celulosa Arauco Filial Norte S.A.",
                "rut": "93458000-1",
                "estado": "ACTIVO",
            },
            {
                "codigo_sap": "0001004590",
                "nombre_holding": "Celulosa Arauco",
                "razon_social": "Celulosa Arauco Filial Sur S.A.",
                "rut": "93458001-K",
                "estado": "ACTIVO",
            },
            {
                "codigo_sap": "0002001122",
                "nombre_holding": "Fruticola del Sur",
                "razon_social": "Exportadora Fruticola del Sur Ltda.",
                "rut": "76890123-4",
                "estado": "ACTIVO",
            },
            {
                "codigo_sap": "0003009988",
                "nombre_holding": "Cliente Suspendido",
                "razon_social": "Comercializadora Inactiva S.A.",
                "rut": "77111222-3",
                "estado": "INACTIVO",
            },
        ]

        for datos_cliente in clientes_base:
            ClienteSAP.objects.get_or_create(
                codigo_sap=datos_cliente["codigo_sap"],
                defaults=datos_cliente,
            )

        contratos_base = [
            ("CTR-2026-001", "0001004589"),
            ("CTR-2026-002", "0001004590"),
            ("CTR-2026-003", "0002001122"),
        ]
        for numero_contrato, codigo_sap in contratos_base:
            ContratoMarco.objects.get_or_create(
                numero_contrato=numero_contrato,
                defaults={
                    "cliente_id": codigo_sap,
                    "fecha_inicio": date(2026, 1, 1),
                    "fecha_termino": date(2026, 12, 31),
                    "estado": "VIGENTE",
                },
            )

        nombre_asistente = os.getenv("USUARIO_ASISTENTE_INICIAL", "").strip()
        nombre_supervisor = os.getenv("USUARIO_SUPERVISOR_INICIAL", "").strip()
        nombre_admin = os.getenv("USUARIO_ADMIN_INICIAL", "").strip()
        clave_inicial = os.getenv("CLAVE_USUARIOS_INICIALES", "").strip()
        correo_supervisor = os.getenv("MFA_CORREO_SUPERVISOR", "").strip()
        correo_admin = os.getenv("MFA_CORREO_ADMIN", "").strip()

        if clave_inicial and nombre_asistente and nombre_supervisor and nombre_admin:
            usuarios_entorno = [
                (nombre_asistente, f"{nombre_asistente}@msc03.local", clave_inicial, RolUsuario.ASISTENTE, "0001004589"),
                (nombre_supervisor, correo_supervisor or f"{nombre_supervisor}@msc03.local", clave_inicial, RolUsuario.SUPERVISOR, ""),
                (nombre_admin, correo_admin or f"{nombre_admin}@msc03.local", clave_inicial, RolUsuario.ADMINISTRADOR, ""),
            ]
            for nombre_u, correo_u, clave_u, rol_u, cartera_u in usuarios_entorno:
                usuario_obj, _ = User.objects.get_or_create(
                    username=nombre_u,
                    defaults={"email": correo_u},
                )
                if usuario_obj.email != correo_u:
                    usuario_obj.email = correo_u
                usuario_obj.set_password(clave_u)
                usuario_obj.save()
                PerfilUsuario.objects.get_or_create(
                    usuario=usuario_obj,
                    defaults={"rol": rol_u, "cartera_asignada": cartera_u},
                )

        perfil_admin = PerfilUsuario.objects.select_related("usuario").filter(
            rol=RolUsuario.ADMINISTRADOR, activo_logico=True
        ).first()
        perfil_asistente = PerfilUsuario.objects.select_related("usuario").filter(
            rol=RolUsuario.ASISTENTE, activo_logico=True
        ).first()
        perfil_supervisor = PerfilUsuario.objects.select_related("usuario").filter(
            rol=RolUsuario.SUPERVISOR, activo_logico=True
        ).first()

        admin_usuario = perfil_admin.usuario if perfil_admin else None
        asistente_usuario = perfil_asistente.usuario if perfil_asistente else None
        supervisor_usuario = perfil_supervisor.usuario if perfil_supervisor else None

        # precarga reglas demo idempotentes para casos cp-01, cp-02, cp-03, cp-07 y visado
        if asistente_usuario and supervisor_usuario:
            reglas_demo = [
                {
                    "cliente_id": "0001004589",
                    "contrato_num": "CTR-2026-001",
                    "servicio_id": "SERV-001",
                    "familia_servicio": "",
                    "modalidad": ModalidadRegla.FREE_100,
                    "valor_descuento": None,
                    "cuota_limite": None,
                    "cuota_consumida": 0,
                    "estado": EstadoRegla.APROBADA,
                },
                {
                    "cliente_id": "0001004589",
                    "contrato_num": "CTR-2026-001",
                    "servicio_id": None,
                    "familia_servicio": "",
                    "modalidad": ModalidadRegla.DESCUENTO_PCT,
                    "valor_descuento": Decimal("15.00"),
                    "cuota_limite": None,
                    "cuota_consumida": 0,
                    "estado": EstadoRegla.APROBADA,
                },
                {
                    "cliente_id": "0001004590",
                    "contrato_num": "CTR-2026-002",
                    "servicio_id": "SERV-001",
                    "familia_servicio": "",
                    "modalidad": ModalidadRegla.CUOTA_CANTIDAD,
                    "valor_descuento": None,
                    "cuota_limite": 5,
                    "cuota_consumida": 4,
                    "estado": EstadoRegla.APROBADA,
                },
                {
                    "cliente_id": "0002001122",
                    "contrato_num": "CTR-2026-003",
                    "servicio_id": "SERV-002",
                    "familia_servicio": "",
                    "modalidad": ModalidadRegla.DESCUENTO_PCT,
                    "valor_descuento": Decimal("20.00"),
                    "cuota_limite": None,
                    "cuota_consumida": 0,
                    "estado": EstadoRegla.BORRADOR,
                },
            ]
            for rd in reglas_demo:
                existe = CondicionComercial.objects.filter(
                    cliente_id=rd["cliente_id"],
                    servicio_id=rd["servicio_id"],
                    familia_servicio=rd["familia_servicio"],
                    estado=rd["estado"],
                    activo_logico=True,
                ).exists()
                if not existe:
                    contrato_obj = ContratoMarco.objects.get(numero_contrato=rd["contrato_num"])
                    CondicionComercial.objects.create(
                        contrato=contrato_obj,
                        cliente_id=rd["cliente_id"],
                        servicio_id=rd["servicio_id"],
                        familia_servicio=rd["familia_servicio"],
                        modalidad=rd["modalidad"],
                        valor_descuento=rd["valor_descuento"],
                        cuota_limite=rd["cuota_limite"],
                        cuota_consumida=rd["cuota_consumida"],
                        vigencia_desde=date(2026, 1, 1),
                        vigencia_termino=date(2026, 12, 31),
                        estado=rd["estado"],
                        creado_por=asistente_usuario,
                        aprobado_por=supervisor_usuario if rd["estado"] == EstadoRegla.APROBADA else None,
                    )

        llave_env = os.getenv("API_KEY_FACTURACION", "").strip()
        if llave_env and admin_usuario:
            hash_llave = LlaveApiFacturacion.calcular_hash(llave_env)
            if not LlaveApiFacturacion.objects.filter(hash_llave=hash_llave).exists():
                LlaveApiFacturacion.objects.create(
                    nombre="Facturacion Core MSC",
                    prefijo=llave_env[:10],
                    hash_llave=hash_llave,
                    alcance="evaluar_reglas",
                    activa=True,
                    expira_en=timezone.now() + timedelta(days=90),
                    creado_por=admin_usuario,
                )

        total_servicios = CatalogoServicio.objects.count()
        total_clientes = ClienteSAP.objects.count()
        total_contratos = ContratoMarco.objects.count()
        self.stdout.write(
            f"carga completada: {total_servicios} servicios, {total_clientes} clientes, {total_contratos} contratos"
        )
