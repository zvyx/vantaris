import threading
from datetime import datetime, timezone
from django.conf import settings

_cliente_mongo = None
_candado_mongo = threading.Lock()


def obtener_coleccion_consumos():
    global _cliente_mongo
    try:
        import pymongo
    except ImportError:
        return None

    with _candado_mongo:
        if _cliente_mongo is None:
            _cliente_mongo = pymongo.MongoClient(
                settings.MONGO_URI,
                serverSelectionTimeoutMS=1500,
            )
        base = _cliente_mongo[settings.MONGO_DB]
        coleccion = base["logs_consumo"]
        return coleccion


def asegurar_indices_mongo():
    coleccion = obtener_coleccion_consumos()
    if coleccion is None:
        return False
    # retencion legal de 5 anos en segundos
    cinco_anos_segundos = 5 * 365 * 24 * 60 * 60
    coleccion.create_index([("entrada.codigo_sap", 1), ("fecha", -1)])
    coleccion.create_index([("fecha", 1)], expireAfterSeconds=cinco_anos_segundos)
    return True


def guardar_consumo_mongo(documento):
    coleccion = obtener_coleccion_consumos()
    if coleccion is None:
        return False
    try:
        doc = dict(documento)
        doc.setdefault("fecha", datetime.now(timezone.utc))
        coleccion.insert_one(doc)
        return True
    except Exception:
        return False


def registrar_consumo_asincrono(documento):
    # despacha en segundo plano para no afectar la latencia del evaluador
    hilo = threading.Thread(target=guardar_consumo_mongo, args=(documento,), daemon=True)
    hilo.start()


def consultar_logs_consumo(codigo_sap=None, limite=50):
    coleccion = obtener_coleccion_consumos()
    if coleccion is None:
        return []
    try:
        filtro = {}
        if codigo_sap:
            filtro["entrada.codigo_sap"] = codigo_sap.strip()
        cursor = coleccion.find(filtro, {"_id": 0}).sort("fecha", -1).limit(limite)
        return list(cursor)
    except Exception:
        return []
