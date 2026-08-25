# ============================================================
# Configuración de correo saliente
# ============================================================
# Completá estos datos con la cuenta que va a actuar como
# remitente único del sistema (la que envía matrículas,
# contraseñas, y avisos de reportes).
#
# Con Gmail necesitás una "contraseña de aplicación", no tu
# contraseña normal:
#   1. Activá la verificación en 2 pasos en esa cuenta de Gmail
#      (myaccount.google.com/security)
#   2. Buscá "Contraseñas de aplicaciones" (myaccount.google.com/apppasswords)
#   3. Generá una para "Correo" / "Otra", copiala (16 caracteres,
#      sin espacios) y pegala abajo en SMTP_PASSWORD
#
# Si usás el correo institucional u otro proveedor (Outlook,
# Zoho, etc.), pedile a soporte de IT el host y puerto SMTP;
# normalmente el puerto es 587 igual que Gmail.
# ============================================================

SMTP_HOST = "smtp.gmail.com"
SMTP_PORT = 587
SMTP_USER = "sistemadereportedeincidencias@gmail.com"
SMTP_PASSWORD = "isrxuzaiwhejhedj"
REMITENTE_NOMBRE = "Sistema de Reporte de Incidencias"

# Mientras esto esté en False, el sistema NO intenta enviar correos
# de verdad: solo imprime en la consola de Flask qué habría enviado.
# Cambialo a True una vez que completes los datos de arriba.
EMAIL_HABILITADO = True

# URL base donde corre el sistema, para incluir el link de acceso
# en los correos (cambiá esto si lo publicás en otro dominio/puerto)
URL_BASE = "http://localhost:5000"
