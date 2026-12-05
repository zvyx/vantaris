from django.contrib import admin
from apps.usuarios.models import CodigoMFA, LlaveApiFacturacion, PerfilUsuario, TokenRevocado

admin.site.register(PerfilUsuario)
admin.site.register(CodigoMFA)
admin.site.register(TokenRevocado)
admin.site.register(LlaveApiFacturacion)
