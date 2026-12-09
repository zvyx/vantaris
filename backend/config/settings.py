import os
import sys
from pathlib import Path
from datetime import timedelta
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR.parent / ".env")

SECRET_KEY = os.getenv("DJANGO_CLAVE_SECRETA", "clave-desarrollo-temporal-no-usar-en-prod")
DEBUG = os.getenv("DJANGO_DEBUG", "True").lower() == "true"
ALLOWED_HOSTS = os.getenv("DJANGO_HOSTS_PERMITIDOS", "localhost,127.0.0.1,msc-backend").split(",")

# detecta dependencias opcionales instaladas para compatibilidad local y docker
def modulo_disponible(nombre):
    try:
        __import__(nombre)
        return True
    except ImportError:
        return False


INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "rest_framework_simplejwt",
    "apps.comun",
    "apps.usuarios",
    "apps.clientes",
    "apps.servicios",
    "apps.contratos",
    "apps.auditoria",
    "apps.reglas",
]

if modulo_disponible("corsheaders"):
    INSTALLED_APPS.append("corsheaders")

if modulo_disponible("drf_spectacular"):
    INSTALLED_APPS.append("drf_spectacular")

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
]

if modulo_disponible("corsheaders"):
    MIDDLEWARE.append("corsheaders.middleware.CorsMiddleware")

MIDDLEWARE += [
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

# usa sqlite en pruebas unitarias locales o si no se define postgres
USAR_SQLITE = "test" in sys.argv or os.getenv("USAR_SQLITE", "False").lower() == "true"

if USAR_SQLITE:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db_local.sqlite3",
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.getenv("POSTGRES_DB", "msc03_condiciones"),
            "USER": os.getenv("POSTGRES_USER", "msc_usuario"),
            "PASSWORD": os.getenv("POSTGRES_PASSWORD", "msc_clave_local"),
            "HOST": os.getenv("POSTGRES_HOST", "msc-postgres"),
            "PORT": os.getenv("POSTGRES_PORT", "5432"),
            # mantiene conexiones abiertas para reducir latencia
            "CONN_MAX_AGE": 60,
        }
    }
    sslmode_pg = os.getenv("POSTGRES_SSLMODE", "").strip()
    if sslmode_pg:
        DATABASES["default"]["OPTIONS"] = {"sslmode": sslmode_pg}

# hashing de claves con bcrypt
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.BCryptSHA256PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]

LANGUAGE_CODE = "es-cl"
TIME_ZONE = "America/Santiago"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 50,
}

if modulo_disponible("drf_spectacular"):
    REST_FRAMEWORK["DEFAULT_SCHEMA_CLASS"] = "drf_spectacular.openapi.AutoSchema"
    SPECTACULAR_SETTINGS = {
        "TITLE": "API MSC-03 Condiciones Comerciales",
        "DESCRIPTION": "servicios maestros y motor de condiciones comerciales especiales",
        "VERSION": "1.0.0",
    }

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=1),
    "ROTATE_REFRESH_TOKENS": True,
}

# configuracion de mongodb y correo smtp externo
MONGO_URI = os.getenv("MONGO_URI", "mongodb://msc-mongo:27017/")
MONGO_DB = os.getenv("MONGO_DB", "msc03_auditoria")

EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
EMAIL_HOST = os.getenv("SMTP_HOST", "msc-correo")
EMAIL_PORT = int(os.getenv("SMTP_PORT", "1025"))
EMAIL_HOST_USER = os.getenv("SMTP_USUARIO", "")
EMAIL_HOST_PASSWORD = os.getenv("SMTP_CLAVE", "")
EMAIL_USE_TLS = os.getenv("SMTP_USE_TLS", "False").lower() == "true"
EMAIL_USE_SSL = os.getenv("SMTP_USE_SSL", "False").lower() == "true"
EMAIL_TIMEOUT = 5
DEFAULT_FROM_EMAIL = os.getenv("SMTP_REMITENTE", "no-responder@msc03.local")

_origenes_extra = [
    o.strip() for o in os.getenv("DJANGO_CORS_ORIGENES", "").split(",") if o.strip()
]
CORS_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    *_origenes_extra,
]
CSRF_TRUSTED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    *_origenes_extra,
]
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
