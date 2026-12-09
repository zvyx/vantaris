proyecto msc-03 condiciones comerciales especiales
proyecto integrado tihv43, seccion p3-c6, grupo g02 vantaris s.a.

integrantes:
camila beatriz martinez herrera
liliana mayerlin arias aranda
cristian andres romero hardy
lender jhosep gomez hernandez

de que trata el sistema:
es una aplicacion web para ordenar y revisar las condiciones comerciales especiales de los clientes, como descuentos, servicios gratis y paquetes con limite de usos. la parte visual esta en la carpeta frontend y la parte del servidor en la carpeta backend, guardando los datos principales en postgres y el registro de consultas de facturacion en mongodb.

como levantarlo en el computador con docker:
1. copiar el archivo .env.example y dejarlo como .env (en windows powershell: Copy-Item .env.example .env).
2. abrir una terminal en la carpeta del proyecto y correr: docker compose up -d --build
3. cuando terminen de iniciar los contenedores, crear las tablas y cargar los datos de prueba con estos dos comandos:
docker compose exec msc-backend python manage.py migrate
docker compose exec msc-backend python manage.py cargar_datos_iniciales
4. abrir en el navegador:
http://localhost:3000 para entrar al sistema
http://localhost:8025 para ver los correos con codigos de verificacion

datos de prueba y cuentas para ingresar:
al correr la carga inicial quedan disponibles 400 servicios (del SERV-001 al SERV-400), cuatro clientes de ejemplo (0001004589, 0001004590, 0002001122 y uno bloqueado 0003009988) con sus contratos y algunas condiciones listas para probar descuentos, limites de usos y aprobaciones pendientes.
para las pruebas de facturacion externa se usa la llave llave-facturacion-local-reemplazar.

cuentas disponibles (la clave para todas es Password1.):
- asistente1: entra directo, puede crear condiciones en borrador y usar el simulador
- supervisor1: pide un codigo de 6 digitos enviado al correo (se ve en http://localhost:8025), puede aprobar, rechazar y anular condiciones
- admin1: pide un codigo de 6 digitos enviado al correo, administra usuarios y llaves de facturacion

notas sobre cambios respecto al informe anterior:
se cargaron servicios genericos del SERV-001 al SERV-400 porque no estaban los nombres reales de tarifas del cliente, el registro de consultas quedo guardado como logs_consumo y en pruebas locales en un solo computador se trabajo con un tiempo limite de 800 ms.
