from django.conf import settings
from django.db import connection
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView


def verificar_conexion_sql():
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        return {"conectado": True, "motor": settings.DATABASES["default"]["ENGINE"]}
    except Exception as error:
        return {"conectado": False, "detalle": str(error)}


def verificar_conexion_mongo():
    try:
        import pymongo

        cliente = pymongo.MongoClient(settings.MONGO_URI, serverSelectionTimeoutMS=1500)
        cliente.admin.command("ping")
        return {"conectado": True, "base": settings.MONGO_DB}
    except ImportError:
        return {"conectado": False, "detalle": "driver pymongo no instalado en entorno local"}
    except Exception as error:
        return {"conectado": False, "detalle": str(error)}


class VistaSaludSistema(APIView):
    permission_classes = [AllowAny]

    # verifica estado basico de api y bases de datos
    def get(self, request):
        estado_sql = verificar_conexion_sql()
        estado_mongo = verificar_conexion_mongo()
        codigo_http = status.HTTP_200_OK if estado_sql["conectado"] else status.HTTP_503_SERVICE_UNAVAILABLE
        return Response(
            {
                "servicio": "msc03-condiciones-comerciales",
                "estado": "operativo" if estado_sql["conectado"] else "degradado",
                "base_relacional": estado_sql,
                "base_documental": estado_mongo,
            },
            status=codigo_http,
        )
