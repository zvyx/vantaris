import os
import sys

# ruta raiz del proyecto django para ejecucion en directadmin passenger
RUTA_BACKEND = os.path.dirname(os.path.abspath(__file__))
if RUTA_BACKEND not in sys.path:
    sys.path.insert(0, RUTA_BACKEND)

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

from config.wsgi import application  # noqa: E402,F401
