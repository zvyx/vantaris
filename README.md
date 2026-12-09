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
1. copiar el archivo .env.example y dejarlo como .env (en windows powershell: Copy-Item .env.example .env), completando ahi las claves, correos y llave de facturacion que quieras usar en tu entorno.
2. abrir una terminal en la carpeta del proyecto y correr: docker compose up -d --build
3. cuando terminen de iniciar los contenedores, crear las tablas y cargar los datos base con estos dos comandos:
docker compose exec msc-backend python manage.py migrate
docker compose exec msc-backend python manage.py cargar_datos_iniciales
4. abrir en el navegador:
http://localhost:3000 para entrar al sistema
http://localhost:8025 para ver los correos locales con codigos de verificacion

datos iniciales y accesos:
al correr la carga inicial quedan disponibles 400 servicios (del SERV-001 al SERV-400) y cuatro clientes de ejemplo (0001004589, 0001004590, 0002001122 y uno bloqueado 0003009988) con sus contratos.
por seguridad, el repositorio no incluye contraseñas, usuarios ni llaves de acceso publicadas. las cuentas por rol (asistente, supervisor y administrador) y la llave de facturacion se definen de forma privada en el archivo .env o desde administracion, y se entregan aparte al docente en la ficha de evaluacion.

notas sobre cambios respecto al informe anterior:
se cargaron servicios genericos del SERV-001 al SERV-400 porque no estaban los nombres reales de tarifas del cliente, el registro de consultas quedo guardado como logs_consumo y en pruebas locales en un solo computador se trabajo con un tiempo limite de 800 ms.
