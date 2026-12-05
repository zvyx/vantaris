import os
import re
import time
import uuid
from django.core.exceptions import ValidationError


# genera identificador uuidv7 ordenable por tiempo
def generar_uuid_v7():
    milisegundos = int(time.time() * 1000)
    aleatorio = int.from_bytes(os.urandom(10), "big")
    valor = (milisegundos & 0xFFFFFFFFFFFF) << 80
    valor |= 0x7000 << 64
    valor |= 0x8000000000000000 | (aleatorio & 0x3FFFFFFFFFFFFFFF)
    return uuid.UUID(int=valor)


# valida formato estricto de codigo sap de 10 digitos numericos
def validar_codigo_sap(valor):
    texto = str(valor or "").strip()
    if not re.fullmatch(r"\d{10}", texto):
        raise ValidationError("el codigo sap debe tener exactamente 10 digitos numericos")
    return texto


# valida formato basico de rut chileno
def validar_rut(valor):
    texto = str(valor or "").strip().upper()
    if not re.fullmatch(r"\d{7,8}-[\dK]", texto):
        raise ValidationError("el rut debe tener formato 12345678-9 o 12345678-K")
    return texto
