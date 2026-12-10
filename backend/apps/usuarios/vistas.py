from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.usuarios.models import LlaveApiFacturacion, PerfilUsuario, RolUsuario
from apps.usuarios.permisos import EsAdministradorTI, EsComercialAutenticado
from apps.usuarios.serializadores import (
    CrearUsuarioSerializador,
    IngresoSerializador,
    LlaveApiSerializador,
    PerfilUsuarioSerializador,
    VerificacionMFASerializador,
)
from apps.usuarios.servicios import (
    ErrorServicioCorreoMFA,
    crear_usuario_con_rol,
    iniciar_sesion,
    revocar_token_usuario,
    rotar_llave_facturacion,
    verificar_codigo_mfa,
)


class VistaIngreso(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializador = IngresoSerializador(data=request.data)
        serializador.is_valid(raise_exception=True)
        try:
            resultado, error = iniciar_sesion(
                serializador.validated_data["usuario"],
                serializador.validated_data["clave"],
            )
        except ErrorServicioCorreoMFA as exc:
            return Response(
                {
                    "error": "SMTP_NO_DISPONIBLE",
                    "detalle": str(exc),
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if error:
            return Response({"error": error}, status=status.HTTP_401_UNAUTHORIZED)
        return Response(resultado, status=status.HTTP_200_OK)


class VistaVerificarMFA(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializador = VerificacionMFASerializador(data=request.data)
        serializador.is_valid(raise_exception=True)
        resultado, error = verificar_codigo_mfa(
            serializador.validated_data["usuario"],
            serializador.validated_data["codigo"],
        )
        if error:
            return Response({"error": error}, status=status.HTTP_401_UNAUTHORIZED)
        return Response(resultado, status=status.HTTP_200_OK)


class VistaRevocarToken(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        jti = request.auth.get("jti") if request.auth and hasattr(request.auth, "get") else None
        if not jti:
            return Response({"error": "token sin identificador jti"}, status=status.HTTP_400_BAD_REQUEST)
        revocar_token_usuario(request.user, jti)
        return Response({"detalle": "sesion revocada"}, status=status.HTTP_200_OK)


class VistaListaCrearUsuarios(APIView):
    permission_classes = [EsAdministradorTI]

    def get(self, request):
        perfiles = PerfilUsuario.objects.select_related("usuario").filter(activo_logico=True)
        return Response(PerfilUsuarioSerializador(perfiles, many=True).data, status=status.HTTP_200_OK)

    def post(self, request):
        serializador = CrearUsuarioSerializador(data=request.data)
        serializador.is_valid(raise_exception=True)
        datos = serializador.validated_data
        usuario = crear_usuario_con_rol(
            nombre_usuario=datos["usuario"],
            correo=datos["correo"],
            clave=datos["clave"],
            rol=datos["rol"],
            cartera=datos.get("cartera_asignada", ""),
        )
        return Response(PerfilUsuarioSerializador(usuario.perfil).data, status=status.HTTP_201_CREATED)


class VistaDetalleUsuario(APIView):
    permission_classes = [EsAdministradorTI]

    def patch(self, request, perfil_id):
        perfil = get_object_or_404(PerfilUsuario, id=perfil_id)
        nuevo_rol = request.data.get("rol")
        if nuevo_rol:
            if nuevo_rol not in RolUsuario.values:
                return Response({"error": "rol invalido"}, status=status.HTTP_400_BAD_REQUEST)
            perfil.rol = nuevo_rol
        if "activo_logico" in request.data:
            activo = bool(request.data["activo_logico"])
            perfil.activo_logico = activo
            perfil.usuario.is_active = activo
            perfil.usuario.save(update_fields=["is_active"])
        perfil.save()
        return Response(PerfilUsuarioSerializador(perfil).data, status=status.HTTP_200_OK)


class VistaSupervisoresActivos(APIView):
    permission_classes = [EsComercialAutenticado]

    def get(self, request):
        perfiles = PerfilUsuario.objects.select_related("usuario").filter(
            rol=RolUsuario.SUPERVISOR,
            activo_logico=True,
            usuario__is_active=True,
        )
        datos = [{"id": p.usuario_id, "usuario": p.usuario.username} for p in perfiles]
        return Response(datos, status=status.HTTP_200_OK)


class VistaLlavesApiFacturacion(APIView):
    permission_classes = [EsAdministradorTI]

    def get(self, request):
        llaves = LlaveApiFacturacion.objects.all()
        return Response(LlaveApiSerializador(llaves, many=True).data, status=status.HTTP_200_OK)

    def post(self, request):
        nombre = request.data.get("nombre", "Facturacion Core MSC")
        registro, llave_plana = rotar_llave_facturacion(request.user, nombre=nombre)
        datos = LlaveApiSerializador(registro).data
        datos["llave_plana"] = llave_plana
        return Response(datos, status=status.HTTP_201_CREATED)
