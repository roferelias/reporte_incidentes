import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import email_config as cfg


def enviar_correo(destinatario, asunto, cuerpo_html):
    """
    Envía un correo HTML a través del SMTP configurado en email_config.py.

    Nunca lanza una excepción hacia quien la llama: si falla (o si el envío
    de correos está deshabilitado), devuelve False y deja un registro en la
    consola de Flask, para no interrumpir el flujo principal (crear usuario,
    reportar incidencia, etc.) por un problema de correo.
    """
    if not destinatario:
        return False

    if not cfg.EMAIL_HABILITADO:
        print(f"📧 [correo deshabilitado] Para: {destinatario} | Asunto: {asunto}")
        return False

    try:
        msg = MIMEMultipart('alternative')
        msg['Subject'] = asunto
        msg['From'] = f"{cfg.REMITENTE_NOMBRE} <{cfg.SMTP_USER}>"
        msg['To'] = destinatario

        msg.attach(MIMEText(cuerpo_html, 'html'))

        with smtplib.SMTP(cfg.SMTP_HOST, cfg.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(cfg.SMTP_USER, cfg.SMTP_PASSWORD)
            server.sendmail(cfg.SMTP_USER, destinatario, msg.as_string())

        print(f"📧 Correo enviado a {destinatario}: {asunto}")
        return True

    except Exception as err:
        print(f"❌ Error al enviar correo a {destinatario}: {err}")
        return False


def _plantilla_base(titulo, color, contenido_html):
    """Envoltorio HTML común para todos los correos del sistema."""
    return f"""
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 10px; overflow: hidden;">
      <div style="background: {color}; padding: 20px 24px;">
        <h2 style="color: white; margin: 0; font-size: 18px;">📋 Sistema de Reporte de Incidencias</h2>
      </div>
      <div style="padding: 24px; color: #333; line-height: 1.5;">
        <h3 style="margin-top: 0; color: {color};">{titulo}</h3>
        {contenido_html}
      </div>
      <div style="background: #f5f5f5; padding: 14px 24px; font-size: 12px; color: #999;">
        Este es un mensaje automático, por favor no respondas a este correo.
      </div>
    </div>
    """


def correo_credenciales(nombre, matricula, password_temporal, tipo_cuenta="usuario"):
    """Correo con matrícula + contraseña temporal (usuarios y áreas responsables)."""
    contenido = f"""
      <p>Hola <strong>{nombre}</strong>,</p>
      <p>Se creó tu cuenta de {tipo_cuenta} en el Sistema de Reporte de Incidencias. Estos son tus datos de acceso:</p>
      <div style="background: #e6f0ff; border-radius: 8px; padding: 16px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Matrícula:</strong> {matricula}</p>
        <p style="margin: 4px 0;"><strong>Contraseña temporal:</strong> {password_temporal}</p>
      </div>
      <p>Por seguridad, el sistema te va a pedir <strong>cambiar esta contraseña</strong> la primera vez que ingreses.</p>
      <p>
        <a href="{cfg.URL_BASE}" style="background: #0066cc; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; display: inline-block; margin-top: 8px;">
          Ingresar al sistema
        </a>
      </p>
    """
    return _plantilla_base("Tu cuenta fue creada", "#0066cc", contenido)


def correo_confirmacion_reporte(nombre, tipo_incidencia, area_nombre, ubicacion):
    """Correo al reportante confirmando que su reporte fue recibido y derivado."""
    contenido = f"""
      <p>Hola <strong>{nombre}</strong>,</p>
      <p>Tu reporte fue recibido correctamente y derivado al área correspondiente para su atención.</p>
      <div style="background: #e6f0ff; border-radius: 8px; padding: 16px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Tipo de incidencia:</strong> {tipo_incidencia}</p>
        <p style="margin: 4px 0;"><strong>Ubicación:</strong> {ubicacion}</p>
        <p style="margin: 4px 0;"><strong>Derivado a:</strong> {area_nombre}</p>
      </div>
      <p>Te vamos a avisar por este mismo medio cuando el área responsable marque tu reporte como resuelto.</p>
    """
    return _plantilla_base("Recibimos tu reporte", "#0066cc", contenido)


def correo_nuevo_reporte_area(area_nombre, tipo_incidencia, ubicacion, descripcion, reportante_nombre, reportante_rol):
    """Correo al área responsable avisando que tiene un nuevo reporte asignado."""
    rol_label = {"estudiante": "Estudiante", "docente": "Docente"}.get(reportante_rol, "")
    reportante_texto = f"{reportante_nombre} ({rol_label})" if rol_label else reportante_nombre

    contenido = f"""
      <p>Hola,</p>
      <p>Le llegó un nuevo reporte a <strong>{area_nombre}</strong>:</p>
      <div style="background: #fff4e0; border-radius: 8px; padding: 16px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Tipo de incidencia:</strong> {tipo_incidencia}</p>
        <p style="margin: 4px 0;"><strong>Ubicación:</strong> {ubicacion}</p>
        <p style="margin: 4px 0;"><strong>Reportado por:</strong> {reportante_texto}</p>
        <p style="margin: 4px 0;"><strong>Descripción:</strong> {descripcion}</p>
      </div>
      <p>
        <a href="{cfg.URL_BASE}" style="background: #f39c12; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; display: inline-block; margin-top: 8px;">
          Ver en el panel
        </a>
      </p>
    """
    return _plantilla_base("Nuevo reporte asignado", "#f39c12", contenido)


def correo_reporte_resuelto(nombre, tipo_incidencia, ubicacion, notas_tecnico):
    """Correo al reportante avisando que su reporte fue resuelto."""
    notas_html = (
        f"<p style='margin: 4px 0;'><strong>Notas del técnico:</strong> {notas_tecnico}</p>"
        if notas_tecnico else ""
    )
    contenido = f"""
      <p>Hola <strong>{nombre}</strong>,</p>
      <p>Tu reporte fue marcado como <strong>resuelto</strong>. ¡Gracias por tu paciencia!</p>
      <div style="background: #e3fcef; border-radius: 8px; padding: 16px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Tipo de incidencia:</strong> {tipo_incidencia}</p>
        <p style="margin: 4px 0;"><strong>Ubicación:</strong> {ubicacion}</p>
        {notas_html}
      </div>
      <p>Si el problema persiste, podés volver a reportarlo desde el sistema.</p>
    """
    return _plantilla_base("Tu reporte fue resuelto", "#27ae60", contenido)
