import os
import sys
from pathlib import Path

# permite ejecutar el script directamente desde la raiz de backend
raiz_backend = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(raiz_backend))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django

django.setup()

from django.core.management import call_command

if __name__ == "__main__":
    call_command("cargar_datos_iniciales")
