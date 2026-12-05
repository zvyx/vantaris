import os
from datetime import date, timedelta
from decimal import Decimal
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from apps.clientes.models import ClienteSAP
from apps.contratos.models import ContratoMarco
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

        usuarios_demo = [
            ("asistente1", "asistente1@msc03.local", "Password1.", RolUsuario.ASISTENTE, "0001004589"),
            ("supervisor1", "supervisor1@msc03.local", "Password1.", RolUsuario.SUPERVISOR, ""),
            ("admin1", "admin1@msc03.local", "Password1.", RolUsuario.ADMINISTRADOR, ""),
        ]
        admin_usuario = None
        for nombre_u, correo_u, clave_u, rol_u, cartera_u in usuarios_demo:
            usuario_obj, _ = User.objects.get_or_create(
                username=nombre_u,
                defaults={"email": correo_u},
            )
            usuario_obj.set_password(clave_u)
            usuario_obj.save()
            PerfilUsuario.objects.get_or_create(
                usuario=usuario_obj,
                defaults={"rol": rol_u, "cartera_asignada": cartera_u},
            )
            if rol_u == RolUsuario.ADMINISTRADOR:
                admin_usuario = usuario_obj

        llave_env = os.getenv("API_KEY_FACTURACION", "llave-facturacion-local-reemplazar")
        hash_llave = LlaveApiFacturacion.calcular_hash(llave_env)
        if admin_usuario and not LlaveApiFacturacion.objects.filter(hash_llave=hash_llave).exists():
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
