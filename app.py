from flask import Flask, request, jsonify, session, render_template
from flask_cors import CORS
from functools import wraps
from db_connection import execute_query
from datetime import datetime
import hashlib
import random
import string
import email_service

# ==================== CONFIGURACIÓN ====================

app = Flask(__name__, template_folder='templates', static_folder='static')
app.secret_key = 'sistema_incidencias_2026'
CORS(app)

# ==================== FUNCIONES AUXILIARES ====================

def generar_matricula(rol):
    """Genera matrícula automática según rol"""
    query = "SELECT proximo_matricula_estudiante, proximo_matricula_docente, proximo_matricula_mantenimiento FROM configuracion WHERE id = 1"
    config = execute_query(query, fetch=True)
    
    if not config:
        return None
    
    config = config[0]
    
    if rol == 'estudiante':
        matricula = str(config['proximo_matricula_estudiante'])
        execute_query(
            "UPDATE configuracion SET proximo_matricula_estudiante = proximo_matricula_estudiante + 1 WHERE id = 1",
            fetch=False
        )
    elif rol == 'docente':
        matricula = str(config['proximo_matricula_docente'])
        execute_query(
            "UPDATE configuracion SET proximo_matricula_docente = proximo_matricula_docente + 1 WHERE id = 1",
            fetch=False
        )
    elif rol == 'mantenimiento':
        matricula = str(config['proximo_matricula_mantenimiento'])
        execute_query(
            "UPDATE configuracion SET proximo_matricula_mantenimiento = proximo_matricula_mantenimiento + 1 WHERE id = 1",
            fetch=False
        )
    else:
        return None
    
    return matricula

def crear_cuenta_area(id_area, nombre_area, correo_area):
    """
    Crea la cuenta de acceso (rol mantenimiento) vinculada a un área responsable.
    Devuelve (matricula, password_temporal) o (None, None) si falla.
    """
    matricula = generar_matricula('mantenimiento')
    if not matricula:
        return None, None

    password_temporal = generar_contraseña_temporal()

    insert_query = """
        INSERT INTO usuarios (matricula, nombre, apellido, email, password, rol, primer_login, activo, id_area_responsable)
        VALUES (%s, %s, %s, %s, %s, 'mantenimiento', TRUE, TRUE, %s)
    """
    result = execute_query(
        insert_query,
        (matricula, nombre_area, '', correo_area, password_temporal, id_area),
        fetch=False
    )

    if result is None or result == 0:
        return None, None

    # Enviar correo con matrícula y contraseña temporal (si falla, no interrumpe la creación)
    email_service.enviar_correo(
        correo_area,
        "Tu cuenta de acceso fue creada - Sistema de Incidencias",
        email_service.correo_credenciales(nombre_area, matricula, password_temporal, tipo_cuenta='área responsable')
    )

    return matricula, password_temporal

def generar_contraseña_temporal():
    """Genera contraseña temporal de 8 caracteres"""
    return ''.join(random.choices(string.ascii_letters + string.digits, k=8))

def hash_password(password):
    """Hashea la contraseña"""
    return hashlib.sha256(password.encode()).hexdigest()

def require_login(f):
    """Decorador para verificar si está logueado"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'No autenticado'}), 401
        return f(*args, **kwargs)
    return decorated_function

def require_role(*roles):
    """Decorador para verificar rol del usuario"""
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            if 'user_id' not in session:
                return jsonify({'error': 'No autenticado'}), 401
            
            if session.get('rol') not in roles:
                return jsonify({'error': 'Acceso denegado'}), 403
            
            return f(*args, **kwargs)
        return decorated_function
    return decorator

# ==================== RUTAS PRINCIPALES ====================

@app.route('/')
def index():
    return render_template('Login.html')

@app.route('/admin')
def admin():
    return render_template('Admin.html')

@app.route('/estudiante')
def estudiante():
    return render_template('Estudiante.html')

@app.route('/docente')
def docente():
    return render_template('Docente.html')

@app.route('/mantenimiento')
def mantenimiento():
    return render_template('Mantenimiento.html')

@app.route('/cambiar-contrasena')
def cambiar_contrasena():
    return render_template('CambiarContrasena.html')

# ==================== RUTAS: AUTENTICACIÓN ====================

@app.route('/api/login', methods=['POST'])
def login():
    """Login de usuario"""
    data = request.get_json()
    
    # Validar datos
    if not data or not data.get('matricula') or not data.get('password') or not data.get('rol'):
        return jsonify({'error': 'Datos incompletos'}), 400
    
    matricula = data.get('matricula')
    password = data.get('password')
    rol = data.get('rol')
    
    # Buscar usuario
    query = """
        SELECT u.id, u.nombre, u.apellido, u.email, u.matricula, u.rol, u.primer_login,
               u.id_area_responsable, a.nombre AS area_nombre
        FROM usuarios u
        LEFT JOIN areas_responsables a ON u.id_area_responsable = a.id
        WHERE u.matricula = %s AND u.rol = %s AND u.activo = 1
    """
    user = execute_query(query, (matricula, rol), fetch=True)
    
    if not user:
        return jsonify({'error': 'Usuario o contraseña incorrectos'}), 401
    
    user = user[0]
    
    # Verificar contraseña
    query_verify = "SELECT password FROM usuarios WHERE id = %s"
    pwd_result = execute_query(query_verify, (user['id'],), fetch=True)
    
    if not pwd_result or pwd_result[0]['password'] != password:
        return jsonify({'error': 'Usuario o contraseña incorrectos'}), 401
    
    # Crear sesión
    session['user_id'] = user['id']
    session['nombre'] = user['nombre']
    session['apellido'] = user['apellido']
    session['rol'] = user['rol']
    session['matricula'] = user['matricula']
    session['id_area_responsable'] = user['id_area_responsable']
    
    return jsonify({
        'success': True,
        'primer_login': user['primer_login'],
        'user': {
            'id': user['id'],
            'nombre': user['nombre'],
            'apellido': user['apellido'],
            'email': user['email'],
            'matricula': user['matricula'],
            'rol': user['rol'],
            'area_nombre': user['area_nombre']
        }
    }), 200

@app.route('/api/logout', methods=['POST'])
@require_login
def logout():
    """Logout de usuario"""
    session.clear()
    return jsonify({'success': True}), 200

@app.route('/api/current-user', methods=['GET'])
@require_login
def current_user():
    """Obtiene el usuario actual"""
    return jsonify({
        'id': session.get('user_id'),
        'nombre': session.get('nombre'),
        'apellido': session.get('apellido'),
        'rol': session.get('rol'),
        'matricula': session.get('matricula')
    }), 200

# ==================== RUTAS: CAMBIAR CONTRASEÑA ====================

@app.route('/api/cambiar-password', methods=['POST'])
@require_login
def cambiar_password():
    """Cambia la contraseña del usuario"""
    data = request.get_json()
    
    if not data or not data.get('password_actual') or not data.get('password_nuevo'):
        return jsonify({'error': 'Datos incompletos'}), 400
    
    user_id = session.get('user_id')
    password_actual = data.get('password_actual')
    password_nuevo = data.get('password_nuevo')
    
    # Verificar contraseña actual
    query = "SELECT password FROM usuarios WHERE id = %s"
    result = execute_query(query, (user_id,), fetch=True)
    
    if not result or result[0]['password'] != password_actual:
        return jsonify({'error': 'Contraseña actual incorrecta'}), 401
    
    # Validar contraseña nueva
    if len(password_nuevo) < 6:
        return jsonify({'error': 'La contraseña debe tener al menos 6 caracteres'}), 400
    
    # Actualizar contraseña
    update_query = "UPDATE usuarios SET password = %s, primer_login = FALSE WHERE id = %s"
    result = execute_query(update_query, (password_nuevo, user_id), fetch=False)
    
    if result is None or result == 0:
        return jsonify({'error': 'Error al actualizar contraseña'}), 500
    
    return jsonify({'success': True, 'message': 'Contraseña actualizada correctamente'}), 200

# ==================== RUTAS: ADMIN - CREAR USUARIOS ====================

@app.route('/api/admin/crear-usuario', methods=['POST'])
@require_role('admin')
def crear_usuario():
    """Crea un nuevo usuario (estudiante o docente)"""
    data = request.get_json()
    
    rol = data.get('rol')
    
    # Validar rol
    if rol not in ['estudiante', 'docente']:
        return jsonify({'error': 'Rol no válido'}), 400
    
    # Validar campos obligatorios
    campos_obligatorios = ['nombre', 'apellido', 'email', 'ci', 'numero_celular', 'direccion', 'fecha_nacimiento']
    for campo in campos_obligatorios:
        if not data.get(campo):
            return jsonify({'error': f'El campo {campo} es obligatorio'}), 400
    
    # Validar carrera (estudiante) / facultad (docente)
    if not data.get('carrera'):
        campo = 'carrera' if rol == 'estudiante' else 'facultad'
        return jsonify({'error': f'La {campo} es obligatoria'}), 400
    
    # Generar matrícula automática
    matricula = generar_matricula(rol)
    if not matricula:
        return jsonify({'error': 'Error al generar matrícula'}), 500
    
    # Generar contraseña temporal
    password_temporal = generar_contraseña_temporal()
    
    # Preparar datos para insert
    insert_query = """
        INSERT INTO usuarios (
            matricula, nombre, apellido, email, ci, numero_celular, 
            direccion, fecha_nacimiento, carrera, password, rol, primer_login, activo
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, TRUE, TRUE)
    """
    
    carrera = data.get('carrera')
    
    result = execute_query(
        insert_query,
        (
            matricula,
            data.get('nombre'),
            data.get('apellido'),
            data.get('email'),
            data.get('ci'),
            data.get('numero_celular'),
            data.get('direccion'),
            data.get('fecha_nacimiento'),
            carrera,
            password_temporal,
            rol
        ),
        fetch=False
    )
    
    if result is None or result == 0:
        return jsonify({'error': 'Error al crear usuario. Verifica que CI y email sean únicos'}), 500
    
    # Enviar correo con matrícula y contraseña temporal (si falla, no interrumpe la creación)
    email_service.enviar_correo(
        data.get('email'),
        "Tu cuenta fue creada - Sistema de Incidencias",
        email_service.correo_credenciales(
            data.get('nombre'), matricula, password_temporal,
            tipo_cuenta='estudiante' if rol == 'estudiante' else 'docente'
        )
    )
    
    return jsonify({
        'success': True,
        'message': 'Usuario creado correctamente',
        'usuario': {
            'matricula': matricula,
            'nombre': data.get('nombre'),
            'apellido': data.get('apellido'),
            'email': data.get('email'),
            'password_temporal': password_temporal,
            'rol': rol
        }
    }), 201

@app.route('/api/admin/usuarios', methods=['GET'])
@require_role('admin')
def listar_usuarios():
    """Lista todos los usuarios"""
    query = """
        SELECT id, matricula, nombre, apellido, email, ci, rol, activo, fecha_creacion
        FROM usuarios
        ORDER BY fecha_creacion DESC
    """
    
    result = execute_query(query, fetch=True)
    
    if result is None:
        return jsonify({'error': 'Error al obtener usuarios'}), 500
    
    return jsonify({'usuarios': result}), 200

@app.route('/api/admin/usuarios/<int:id>', methods=['PUT'])
@require_role('admin')
def actualizar_usuario(id):
    """Actualiza datos de un usuario"""
    data = request.get_json()
    
    update_query = """
        UPDATE usuarios
        SET nombre = %s, apellido = %s, email = %s, numero_celular = %s, 
            direccion = %s, carrera = %s, activo = %s
        WHERE id = %s
    """
    
    result = execute_query(
        update_query,
        (
            data.get('nombre'),
            data.get('apellido'),
            data.get('email'),
            data.get('numero_celular'),
            data.get('direccion'),
            data.get('carrera'),
            data.get('activo', True),
            id
        ),
        fetch=False
    )
    
    if result is None or result == 0:
        return jsonify({'error': 'Usuario no encontrado'}), 404
    
    return jsonify({'success': True, 'message': 'Usuario actualizado'}), 200

@app.route('/api/admin/usuarios/<int:id>', methods=['DELETE'])
@require_role('admin')
def eliminar_usuario(id):
    """Elimina (desactiva) un usuario"""
    delete_query = "UPDATE usuarios SET activo = FALSE WHERE id = %s AND rol != 'admin'"
    
    result = execute_query(delete_query, (id,), fetch=False)
    
    if result is None or result == 0:
        return jsonify({'error': 'Usuario no encontrado o no se puede eliminar'}), 404
    
    return jsonify({'success': True, 'message': 'Usuario eliminado'}), 200

@app.route('/api/admin/usuarios/<int:id>/activar', methods=['PUT'])
@require_role('admin')
def activar_usuario(id):
    """Reactiva un usuario previamente desactivado"""
    update_query = "UPDATE usuarios SET activo = TRUE WHERE id = %s"

    result = execute_query(update_query, (id,), fetch=False)

    if result is None or result == 0:
        return jsonify({'error': 'Usuario no encontrado'}), 404

    return jsonify({'success': True, 'message': 'Usuario activado'}), 200

# ==================== RUTAS: ADMIN - AULAS ====================

@app.route('/api/admin/aulas', methods=['POST'])
@require_role('admin')
def create_aula():
    """Crea una nueva aula"""
    data = request.get_json()
    
    if not data or not data.get('nombre') or not data.get('piso'):
        return jsonify({'error': 'Datos incompletos'}), 400
    
    insert_query = """
        INSERT INTO ubicaciones (nombre, tipo, piso, capacidad, cantidad_pcs, cantidad_luces, cantidad_proyectores)
        VALUES (%s, 'aula', %s, %s, %s, %s, %s)
    """
    
    result = execute_query(
        insert_query,
        (
            data.get('nombre'),
            data.get('piso'),
            data.get('capacidad', 40),
            data.get('cantidad_pcs', 0),
            data.get('cantidad_luces', 0),
            data.get('cantidad_proyectores', 0)
        ),
        fetch=False
    )
    
    if result is None or result == 0:
        return jsonify({'error': 'Error al crear aula'}), 500
    
    return jsonify({'success': True, 'message': 'Aula creada correctamente'}), 201

@app.route('/api/admin/aulas/<int:id>', methods=['PUT'])
@require_role('admin')
def update_aula(id):
    """Actualiza un aula"""
    data = request.get_json()
    
    update_query = """
        UPDATE ubicaciones
        SET nombre = %s, piso = %s, capacidad = %s, cantidad_pcs = %s, cantidad_luces = %s, cantidad_proyectores = %s
        WHERE id = %s AND tipo = 'aula'
    """
    
    result = execute_query(
        update_query,
        (
            data.get('nombre'),
            data.get('piso'),
            data.get('capacidad', 40),
            data.get('cantidad_pcs', 0),
            data.get('cantidad_luces', 0),
            data.get('cantidad_proyectores', 0),
            id
        ),
        fetch=False
    )
    
    if result is None or result == 0:
        return jsonify({'error': 'Aula no encontrada'}), 404
    
    return jsonify({'success': True, 'message': 'Aula actualizada'}), 200

@app.route('/api/admin/aulas/<int:id>', methods=['DELETE'])
@require_role('admin')
def delete_aula(id):
    """Elimina un aula"""
    delete_query = "DELETE FROM ubicaciones WHERE id = %s AND tipo = 'aula'"
    
    result = execute_query(delete_query, (id,), fetch=False)
    
    if result is None or result == 0:
        return jsonify({'error': 'Aula no encontrada'}), 404
    
    return jsonify({'success': True, 'message': 'Aula eliminada'}), 200

# ==================== RUTAS: ADMIN - LABORATORIOS ====================

@app.route('/api/admin/laboratorios', methods=['POST'])
@require_role('admin')
def create_laboratorio():
    """Crea un nuevo laboratorio"""
    data = request.get_json()

    if not data or not data.get('nombre') or not data.get('piso'):
        return jsonify({'error': 'Datos incompletos'}), 400

    insert_query = """
        INSERT INTO ubicaciones (nombre, tipo, piso, capacidad, cantidad_pcs, cantidad_luces, cantidad_proyectores)
        VALUES (%s, 'laboratorio', %s, %s, %s, %s, %s)
    """

    result = execute_query(
        insert_query,
        (
            data.get('nombre'),
            data.get('piso'),
            data.get('capacidad', 30),
            data.get('cantidad_pcs', 0),
            data.get('cantidad_luces', 0),
            data.get('cantidad_proyectores', 0)
        ),
        fetch=False
    )

    if result is None or result == 0:
        return jsonify({'error': 'Error al crear laboratorio'}), 500

    return jsonify({'success': True, 'message': 'Laboratorio creado correctamente'}), 201

@app.route('/api/admin/laboratorios/<int:id>', methods=['PUT'])
@require_role('admin')
def update_laboratorio(id):
    """Actualiza un laboratorio"""
    data = request.get_json()

    update_query = """
        UPDATE ubicaciones
        SET nombre = %s, piso = %s, capacidad = %s, cantidad_pcs = %s, cantidad_luces = %s, cantidad_proyectores = %s
        WHERE id = %s AND tipo = 'laboratorio'
    """

    result = execute_query(
        update_query,
        (
            data.get('nombre'),
            data.get('piso'),
            data.get('capacidad', 30),
            data.get('cantidad_pcs', 0),
            data.get('cantidad_luces', 0),
            data.get('cantidad_proyectores', 0),
            id
        ),
        fetch=False
    )

    if result is None or result == 0:
        return jsonify({'error': 'Laboratorio no encontrado'}), 404

    return jsonify({'success': True, 'message': 'Laboratorio actualizado'}), 200

@app.route('/api/admin/laboratorios/<int:id>', methods=['DELETE'])
@require_role('admin')
def delete_laboratorio(id):
    """Elimina un laboratorio"""
    delete_query = "DELETE FROM ubicaciones WHERE id = %s AND tipo = 'laboratorio'"

    result = execute_query(delete_query, (id,), fetch=False)

    if result is None or result == 0:
        return jsonify({'error': 'Laboratorio no encontrado'}), 404

    return jsonify({'success': True, 'message': 'Laboratorio eliminado'}), 200

# ==================== RUTAS: ADMIN - SANITARIOS ====================

@app.route('/api/admin/sanitarios', methods=['POST'])
@require_role('admin')
def create_sanitario():
    """Crea un nuevo sanitario (solo requiere el piso, el nombre se genera automáticamente)"""
    data = request.get_json()

    if not data or not data.get('piso'):
        return jsonify({'error': 'El piso es obligatorio'}), 400

    piso = data.get('piso')
    nombre = f"Sanitario Piso {piso}"

    insert_query = "INSERT INTO ubicaciones (nombre, tipo, piso) VALUES (%s, 'sanitario', %s)"

    result = execute_query(insert_query, (nombre, piso), fetch=False)

    if result is None or result == 0:
        return jsonify({'error': 'Error al crear sanitario'}), 500

    return jsonify({'success': True, 'message': 'Sanitario creado correctamente'}), 201

@app.route('/api/admin/sanitarios/<int:id>', methods=['PUT'])
@require_role('admin')
def update_sanitario(id):
    """Actualiza el piso de un sanitario"""
    data = request.get_json()

    if not data or not data.get('piso'):
        return jsonify({'error': 'El piso es obligatorio'}), 400

    piso = data.get('piso')
    nombre = f"Sanitario Piso {piso}"

    update_query = "UPDATE ubicaciones SET nombre = %s, piso = %s WHERE id = %s AND tipo = 'sanitario'"

    result = execute_query(update_query, (nombre, piso, id), fetch=False)

    if result is None or result == 0:
        return jsonify({'error': 'Sanitario no encontrado'}), 404

    return jsonify({'success': True, 'message': 'Sanitario actualizado'}), 200

@app.route('/api/admin/sanitarios/<int:id>', methods=['DELETE'])
@require_role('admin')
def delete_sanitario(id):
    """Elimina un sanitario"""
    delete_query = "DELETE FROM ubicaciones WHERE id = %s AND tipo = 'sanitario'"

    result = execute_query(delete_query, (id,), fetch=False)

    if result is None or result == 0:
        return jsonify({'error': 'Sanitario no encontrado'}), 404

    return jsonify({'success': True, 'message': 'Sanitario eliminado'}), 200

# ==================== RUTAS: ADMIN - ÁREAS ====================

@app.route('/api/admin/areas', methods=['POST'])
@require_role('admin')
def create_area():
    """Crea una nueva área responsable y su cuenta de acceso (rol mantenimiento)"""
    data = request.get_json()
    
    if not data or not data.get('nombre') or not data.get('correo'):
        return jsonify({'error': 'Datos incompletos'}), 400
    
    nombre = data.get('nombre')
    correo = data.get('correo')

    insert_query = "INSERT INTO areas_responsables (nombre, correo) VALUES (%s, %s)"
    area_id = execute_query(insert_query, (nombre, correo), fetch=False, return_id=True)
    
    if area_id is None or area_id == 0:
        return jsonify({'error': 'Error al crear área'}), 500

    matricula, password_temporal = crear_cuenta_area(area_id, nombre, correo)

    if not matricula:
        return jsonify({
            'success': True,
            'message': 'El área se creó, pero no se pudo generar la cuenta de acceso automáticamente. Usá "Generar acceso" en la tarjeta del área para reintentarlo.',
            'area': {'id': area_id, 'nombre': nombre, 'correo': correo}
        }), 201

    return jsonify({
        'success': True,
        'message': 'Área creada correctamente',
        'area': {
            'id': area_id,
            'nombre': nombre,
            'correo': correo,
            'matricula': matricula,
            'password_temporal': password_temporal
        }
    }), 201

@app.route('/api/admin/areas/<int:id>', methods=['PUT'])
@require_role('admin')
def update_area(id):
    """Actualiza un área responsable (y sincroniza nombre/correo con su cuenta de acceso)"""
    data = request.get_json()
    
    update_query = """
        UPDATE areas_responsables
        SET nombre = %s, correo = %s
        WHERE id = %s
    """
    
    result = execute_query(update_query, (data.get('nombre'), data.get('correo'), id), fetch=False)
    
    if result is None or result == 0:
        return jsonify({'error': 'Área no encontrada'}), 404

    # Mantener sincronizada la cuenta de acceso del área, si existe
    execute_query(
        "UPDATE usuarios SET nombre = %s, email = %s WHERE id_area_responsable = %s AND rol = 'mantenimiento'",
        (data.get('nombre'), data.get('correo'), id),
        fetch=False
    )
    
    return jsonify({'success': True, 'message': 'Área actualizada'}), 200

@app.route('/api/admin/areas/<int:id>', methods=['DELETE'])
@require_role('admin')
def delete_area(id):
    """Elimina un área responsable"""
    # Verificar que no tenga tipos de incidencia asignados (la FK lo impediría igual,
    # pero así damos un mensaje claro en vez de un error genérico)
    check_query = "SELECT COUNT(*) as total FROM tipos_incidencia WHERE id_area_responsable = %s"
    check_result = execute_query(check_query, (id,), fetch=True)

    if check_result and check_result[0]['total'] > 0:
        total = check_result[0]['total']
        return jsonify({
            'error': f'No se puede eliminar: tiene {total} tipo(s) de incidencia asignados a esta área. Reasignalos a otra área primero (o eliminalos) antes de borrar el área.'
        }), 409

    # Desactivar la cuenta de acceso asociada (si existe) antes de borrar el área
    execute_query(
        "UPDATE usuarios SET activo = FALSE WHERE id_area_responsable = %s AND rol = 'mantenimiento'",
        (id,), fetch=False
    )

    delete_query = "DELETE FROM areas_responsables WHERE id = %s"

    result = execute_query(delete_query, (id,), fetch=False)

    if result is None or result == 0:
        return jsonify({'error': 'Área no encontrada'}), 404

    return jsonify({'success': True, 'message': 'Área eliminada'}), 200

@app.route('/api/admin/areas/<int:id>/generar-acceso', methods=['POST'])
@require_role('admin')
def generar_acceso_area(id):
    """Genera una cuenta de acceso para un área que todavía no tiene una (ej. áreas creadas antes de esta función)"""
    area_result = execute_query(
        "SELECT id, nombre, correo FROM areas_responsables WHERE id = %s", (id,), fetch=True
    )
    if not area_result:
        return jsonify({'error': 'Área no encontrada'}), 404
    area = area_result[0]

    existente = execute_query(
        "SELECT id FROM usuarios WHERE id_area_responsable = %s AND rol = 'mantenimiento' AND activo = TRUE",
        (id,), fetch=True
    )
    if existente:
        return jsonify({'error': 'Esta área ya tiene una cuenta de acceso activa'}), 400

    matricula, password_temporal = crear_cuenta_area(id, area['nombre'], area['correo'])

    if not matricula:
        return jsonify({'error': 'Error al generar la cuenta de acceso'}), 500

    return jsonify({
        'success': True,
        'matricula': matricula,
        'password_temporal': password_temporal
    }), 201

# ==================== RUTAS: INCIDENCIAS ====================

@app.route('/api/incidencias', methods=['GET'])
@require_login
def get_incidencias():
    """Obtiene incidencias según el rol"""
    rol = session.get('rol')
    user_id = session.get('user_id')
    
    if rol == 'estudiante' or rol == 'docente':
        query = """
            SELECT i.id, i.id_usuario, i.id_tipo, i.id_ubicacion, i.descripcion, 
                   i.estado, i.fecha_creacion, i.fecha_solucion, t.nombre as tipo_nombre,
                   u.nombre as ubicacion_nombre
            FROM incidencias i
            LEFT JOIN tipos_incidencia t ON i.id_tipo = t.id
            LEFT JOIN ubicaciones u ON i.id_ubicacion = u.id
            WHERE i.id_usuario = %s
            ORDER BY i.fecha_creacion DESC
        """
        result = execute_query(query, (user_id,), fetch=True)
    
    elif rol == 'mantenimiento':
        id_area = session.get('id_area_responsable')
        query = """
            SELECT i.id, i.id_usuario, i.id_tipo, i.id_ubicacion, i.descripcion, 
                   i.estado, i.fecha_creacion, i.fecha_solucion, t.nombre as tipo_nombre,
                   u.nombre as ubicacion_nombre, u2.nombre as usuario_nombre, u2.rol as usuario_rol
            FROM incidencias i
            LEFT JOIN tipos_incidencia t ON i.id_tipo = t.id
            LEFT JOIN ubicaciones u ON i.id_ubicacion = u.id
            LEFT JOIN usuarios u2 ON i.id_usuario = u2.id
            WHERE t.id_area_responsable = %s
            ORDER BY i.fecha_creacion ASC
        """
        result = execute_query(query, (id_area,), fetch=True)
    
    elif rol == 'admin':
        query = """
            SELECT i.id, i.id_usuario, i.id_tipo, i.id_ubicacion, i.descripcion, 
                   i.estado, i.fecha_creacion, i.fecha_solucion, t.nombre as tipo_nombre,
                   t.id_area_responsable,
                   u.nombre as ubicacion_nombre, u2.nombre as usuario_nombre, u2.rol as usuario_rol
            FROM incidencias i
            LEFT JOIN tipos_incidencia t ON i.id_tipo = t.id
            LEFT JOIN ubicaciones u ON i.id_ubicacion = u.id
            LEFT JOIN usuarios u2 ON i.id_usuario = u2.id
            ORDER BY i.fecha_creacion DESC
        """
        result = execute_query(query, fetch=True)
    
    else:
        return jsonify({'error': 'Rol no válido'}), 403
    
    if result is None:
        return jsonify({'error': 'Error al obtener incidencias'}), 500
    
    return jsonify({'incidencias': result}), 200

@app.route('/api/incidencias/<int:id>', methods=['GET'])
@require_login
def get_incidencia(id):
    """Obtiene una incidencia específica"""
    query = """
        SELECT i.id, i.id_usuario, i.id_tipo, i.id_ubicacion, i.descripcion, 
               i.estado, i.fecha_creacion, i.fecha_solucion, i.notas_tecnico,
               t.nombre as tipo_nombre, t.id_area_responsable, u.nombre as ubicacion_nombre,
               us.nombre as usuario_nombre, us.email as usuario_email, us.rol as usuario_rol
        FROM incidencias i
        LEFT JOIN tipos_incidencia t ON i.id_tipo = t.id
        LEFT JOIN ubicaciones u ON i.id_ubicacion = u.id
        LEFT JOIN usuarios us ON i.id_usuario = us.id
        WHERE i.id = %s
    """
    
    result = execute_query(query, (id,), fetch=True)
    
    if not result:
        return jsonify({'error': 'Incidencia no encontrada'}), 404

    incidencia = result[0]

    # Si es mantenimiento, solo puede ver incidencias de su propia área
    if session.get('rol') == 'mantenimiento':
        if incidencia['id_area_responsable'] != session.get('id_area_responsable'):
            return jsonify({'error': 'No tenés acceso a esta incidencia'}), 403
    
    return jsonify({'incidencia': incidencia}), 200

@app.route('/api/incidencias', methods=['POST'])
@require_login
def create_incidencia():
    """Crea una nueva incidencia"""
    data = request.get_json()
    
    if not data or not data.get('id_tipo') or not data.get('descripcion'):
        return jsonify({'error': 'Datos incompletos'}), 400
    
    user_id = session.get('user_id')
    id_tipo = data.get('id_tipo')
    id_ubicacion = data.get('id_ubicacion')
    descripcion = data.get('descripcion')
    
    # Validar que el tipo existe
    tipo_query = "SELECT id FROM tipos_incidencia WHERE id = %s"
    tipo_result = execute_query(tipo_query, (id_tipo,), fetch=True)
    
    if not tipo_result:
        return jsonify({'error': 'Tipo de incidencia no válido'}), 400
    
    # Crear incidencia
    insert_query = """
        INSERT INTO incidencias (id_usuario, id_tipo, id_ubicacion, descripcion, estado, fecha_creacion)
        VALUES (%s, %s, %s, %s, 'pendiente', NOW())
    """
    
    result = execute_query(insert_query, (user_id, id_tipo, id_ubicacion, descripcion), fetch=False)
    
    if result is None or result == 0:
        return jsonify({'error': 'Error al crear incidencia'}), 500
    
    # Obtener datos del reportante, del tipo y del área para las notificaciones
    notif_query = """
        SELECT u.nombre as usuario_nombre, u.email as usuario_email, u.rol as usuario_rol,
               t.nombre as tipo_nombre, a.nombre as area_nombre, a.correo as area_correo
        FROM tipos_incidencia t
        LEFT JOIN areas_responsables a ON t.id_area_responsable = a.id
        JOIN usuarios u ON u.id = %s
        WHERE t.id = %s
    """
    notif_result = execute_query(notif_query, (user_id, id_tipo), fetch=True)
    
    if notif_result:
        info = notif_result[0]
        
        ubicacion_nombre = "Sin especificar"
        if id_ubicacion:
            ub_result = execute_query("SELECT nombre FROM ubicaciones WHERE id = %s", (id_ubicacion,), fetch=True)
            if ub_result:
                ubicacion_nombre = ub_result[0]['nombre']
        
        # Correo al reportante: confirmación de recepción
        email_service.enviar_correo(
            info['usuario_email'],
            "Recibimos tu reporte - Sistema de Incidencias",
            email_service.correo_confirmacion_reporte(
                info['usuario_nombre'], info['tipo_nombre'],
                info['area_nombre'] or 'el área correspondiente', ubicacion_nombre
            )
        )
        
        # Correo al área responsable: nuevo reporte asignado
        if info['area_correo']:
            email_service.enviar_correo(
                info['area_correo'],
                f"Nuevo reporte: {info['tipo_nombre']}",
                email_service.correo_nuevo_reporte_area(
                    info['area_nombre'], info['tipo_nombre'], ubicacion_nombre,
                    descripcion, info['usuario_nombre'], info['usuario_rol']
                )
            )
    
    return jsonify({'success': True, 'message': 'Incidencia creada correctamente'}), 201

@app.route('/api/incidencias/<int:id>', methods=['PUT'])
@require_role('admin', 'mantenimiento')
def update_incidencia(id):
    """Actualiza el estado de una incidencia"""
    data = request.get_json()
    
    if not data or not data.get('estado'):
        return jsonify({'error': 'Estado requerido'}), 400
    
    nuevo_estado = data.get('estado')
    notas = data.get('notas_tecnico', '')
    
    # Validar estado
    estados_validos = ['pendiente', 'en_revision', 'resuelto']
    if nuevo_estado not in estados_validos:
        return jsonify({'error': 'Estado no válido'}), 400
    
    # Obtener estado anterior y el área a la que pertenece la incidencia
    query_actual = """
        SELECT i.estado, t.id_area_responsable
        FROM incidencias i
        LEFT JOIN tipos_incidencia t ON i.id_tipo = t.id
        WHERE i.id = %s
    """
    result_actual = execute_query(query_actual, (id,), fetch=True)
    
    if not result_actual:
        return jsonify({'error': 'Incidencia no encontrada'}), 404
    
    estado_anterior = result_actual[0]['estado']

    # Si es mantenimiento, solo puede actualizar incidencias de su propia área
    if session.get('rol') == 'mantenimiento':
        if result_actual[0]['id_area_responsable'] != session.get('id_area_responsable'):
            return jsonify({'error': 'No tenés acceso a esta incidencia'}), 403
    
    # Preparar fecha de solución
    fecha_solucion = None
    if nuevo_estado == 'resuelto':
        fecha_solucion = datetime.now()
    
    # Actualizar incidencia
    if fecha_solucion:
        update_query = """
            UPDATE incidencias 
            SET estado = %s, notas_tecnico = %s, fecha_solucion = %s
            WHERE id = %s
        """
        execute_query(update_query, (nuevo_estado, notas, fecha_solucion, id), fetch=False)
    else:
        update_query = """
            UPDATE incidencias 
            SET estado = %s, notas_tecnico = %s
            WHERE id = %s
        """
        execute_query(update_query, (nuevo_estado, notas, id), fetch=False)
    
    # Registrar en historial
    historial_query = """
        INSERT INTO historial_incidencias (id_incidencia, estado_anterior, estado_nuevo, id_usuario_cambio, comentario)
        VALUES (%s, %s, %s, %s, %s)
    """
    execute_query(historial_query, (id, estado_anterior, nuevo_estado, session.get('user_id'), notas), fetch=False)
    
    # Si quedó resuelta, avisarle al reportante por correo
    if nuevo_estado == 'resuelto':
        info_query = """
            SELECT u.nombre as usuario_nombre, u.email as usuario_email,
                   t.nombre as tipo_nombre, ub.nombre as ubicacion_nombre
            FROM incidencias i
            JOIN usuarios u ON i.id_usuario = u.id
            LEFT JOIN tipos_incidencia t ON i.id_tipo = t.id
            LEFT JOIN ubicaciones ub ON i.id_ubicacion = ub.id
            WHERE i.id = %s
        """
        info_result = execute_query(info_query, (id,), fetch=True)
        
        if info_result:
            info = info_result[0]
            email_service.enviar_correo(
                info['usuario_email'],
                "Tu reporte fue resuelto - Sistema de Incidencias",
                email_service.correo_reporte_resuelto(
                    info['usuario_nombre'], info['tipo_nombre'] or 'N/A',
                    info['ubicacion_nombre'] or 'Sin especificar', notas
                )
            )
    
    return jsonify({'success': True, 'message': 'Incidencia actualizada'}), 200

# ==================== RUTAS: UBICACIONES ====================

@app.route('/api/ubicaciones', methods=['GET'])
@require_login
def get_ubicaciones():
    """Obtiene todas las ubicaciones"""
    tipo = request.args.get('tipo')
    
    if tipo:
        query = "SELECT id, nombre, tipo, piso, capacidad, cantidad_pcs, cantidad_luces, cantidad_proyectores FROM ubicaciones WHERE tipo = %s ORDER BY nombre"
        result = execute_query(query, (tipo,), fetch=True)
    else:
        query = "SELECT id, nombre, tipo, piso, capacidad, cantidad_pcs, cantidad_luces, cantidad_proyectores FROM ubicaciones ORDER BY tipo, nombre"
        result = execute_query(query, fetch=True)
    
    if result is None:
        return jsonify({'error': 'Error al obtener ubicaciones'}), 500
    
    return jsonify({'ubicaciones': result}), 200

# ==================== RUTAS: TIPOS DE INCIDENCIA ====================

@app.route('/api/tipos-incidencia', methods=['GET'])
@require_login
def get_tipos_incidencia():
    """Obtiene todos los tipos de incidencia, con el nombre de su área asignada"""
    query = """
        SELECT t.id, t.nombre, t.descripcion, t.categoria, t.id_area_responsable,
               a.nombre AS area_nombre
        FROM tipos_incidencia t
        LEFT JOIN areas_responsables a ON t.id_area_responsable = a.id
        ORDER BY t.nombre
    """
    result = execute_query(query, fetch=True)
    
    if result is None:
        return jsonify({'error': 'Error al obtener tipos'}), 500
    
    return jsonify({'tipos': result}), 200

@app.route('/api/admin/tipos-incidencia', methods=['POST'])
@require_role('admin')
def create_tipo_incidencia():
    """Crea un nuevo tipo de incidencia, asignado a un área responsable"""
    data = request.get_json()

    if not data or not data.get('nombre') or not data.get('categoria') or not data.get('id_area_responsable'):
        return jsonify({'error': 'Datos incompletos'}), 400

    insert_query = """
        INSERT INTO tipos_incidencia (nombre, descripcion, categoria, id_area_responsable)
        VALUES (%s, %s, %s, %s)
    """
    result = execute_query(
        insert_query,
        (data.get('nombre'), data.get('descripcion', ''), data.get('categoria'), data.get('id_area_responsable')),
        fetch=False
    )

    if result is None or result == 0:
        return jsonify({'error': 'Error al crear el tipo de incidencia'}), 500

    return jsonify({'success': True, 'message': 'Tipo de incidencia creado correctamente'}), 201

@app.route('/api/admin/tipos-incidencia/<int:id>', methods=['PUT'])
@require_role('admin')
def update_tipo_incidencia(id):
    """Actualiza un tipo de incidencia (incluye reasignar su área responsable)"""
    data = request.get_json()

    if not data or not data.get('nombre') or not data.get('categoria') or not data.get('id_area_responsable'):
        return jsonify({'error': 'Datos incompletos'}), 400

    update_query = """
        UPDATE tipos_incidencia
        SET nombre = %s, descripcion = %s, categoria = %s, id_area_responsable = %s
        WHERE id = %s
    """
    result = execute_query(
        update_query,
        (data.get('nombre'), data.get('descripcion', ''), data.get('categoria'), data.get('id_area_responsable'), id),
        fetch=False
    )

    if result is None or result == 0:
        return jsonify({'error': 'Tipo de incidencia no encontrado'}), 404

    return jsonify({'success': True, 'message': 'Tipo de incidencia actualizado'}), 200

@app.route('/api/admin/tipos-incidencia/<int:id>', methods=['DELETE'])
@require_role('admin')
def delete_tipo_incidencia(id):
    """Elimina un tipo de incidencia, si no tiene incidencias reportadas con ese tipo"""
    check_query = "SELECT COUNT(*) as total FROM incidencias WHERE id_tipo = %s"
    check_result = execute_query(check_query, (id,), fetch=True)

    if check_result and check_result[0]['total'] > 0:
        total = check_result[0]['total']
        return jsonify({
            'error': f'No se puede eliminar: hay {total} incidencia(s) ya reportadas con este tipo.'
        }), 409

    delete_query = "DELETE FROM tipos_incidencia WHERE id = %s"
    result = execute_query(delete_query, (id,), fetch=False)

    if result is None or result == 0:
        return jsonify({'error': 'Tipo de incidencia no encontrado'}), 404

    return jsonify({'success': True, 'message': 'Tipo de incidencia eliminado'}), 200

# ==================== RUTAS: ÁREAS RESPONSABLES ====================

@app.route('/api/areas', methods=['GET'])
@require_login
def get_areas():
    """Obtiene todas las áreas responsables, junto con la matrícula de su cuenta de acceso (si la tiene)"""
    query = """
        SELECT a.id, a.nombre, a.correo, u.matricula
        FROM areas_responsables a
        LEFT JOIN usuarios u ON u.id_area_responsable = a.id AND u.rol = 'mantenimiento' AND u.activo = TRUE
        ORDER BY a.nombre
    """
    result = execute_query(query, fetch=True)
    
    if result is None:
        return jsonify({'error': 'Error al obtener áreas'}), 500
    
    return jsonify({'areas': result}), 200

# ==================== RUTAS: PERFIL ====================

@app.route('/api/perfil', methods=['GET'])
@require_login
def get_perfil():
    """Obtiene datos del perfil del usuario logueado"""
    user_id = session.get('user_id')
    
    query = """
        SELECT id, matricula, nombre, apellido, email, ci, numero_celular, 
               direccion, fecha_nacimiento, carrera, rol, primer_login
        FROM usuarios WHERE id = %s
    """
    
    result = execute_query(query, (user_id,), fetch=True)
    
    if not result:
        return jsonify({'error': 'Usuario no encontrado'}), 404
    
    return jsonify({'perfil': result[0]}), 200

# ==================== RUTAS: HISTORIAL ====================

@app.route('/api/historial/incidencias/<int:id>', methods=['GET'])
@require_login
def get_historial_incidencia(id):
    """Obtiene el historial de cambios de una incidencia"""
    query = """
        SELECT h.id, h.id_incidencia, h.estado_anterior, h.estado_nuevo, 
               h.id_usuario_cambio, h.comentario, h.fecha_cambio,
               u.nombre as usuario_nombre
        FROM historial_incidencias h
        LEFT JOIN usuarios u ON h.id_usuario_cambio = u.id
        WHERE h.id_incidencia = %s
        ORDER BY h.fecha_cambio DESC
    """
    
    result = execute_query(query, (id,), fetch=True)
    
    if result is None:
        return jsonify({'error': 'Error al obtener historial'}), 500
    
    return jsonify({'historial': result}), 200

# ==================== RUTAS: ESTADÍSTICAS ====================

@app.route('/api/estadisticas', methods=['GET'])
@require_role('admin', 'mantenimiento')
def get_estadisticas():
    """Obtiene estadísticas del sistema"""
    
    query1 = """
        SELECT estado, COUNT(*) as total
        FROM incidencias
        GROUP BY estado
    """
    
    query2 = """
        SELECT t.nombre, COUNT(i.id) as total
        FROM incidencias i
        JOIN tipos_incidencia t ON i.id_tipo = t.id
        GROUP BY i.id_tipo, t.nombre
    """
    
    query3 = """
        SELECT ar.nombre, COUNT(i.id) as total
        FROM incidencias i
        JOIN tipos_incidencia t ON i.id_tipo = t.id
        JOIN areas_responsables ar ON t.id_area_responsable = ar.id
        GROUP BY ar.id, ar.nombre
    """
    
    query4 = """
        SELECT COUNT(*) as total
        FROM usuarios
        WHERE activo = TRUE AND rol IN ('estudiante', 'docente')
    """

    estado_result = execute_query(query1, fetch=True)
    tipo_result = execute_query(query2, fetch=True)
    area_result = execute_query(query3, fetch=True)
    usuarios_result = execute_query(query4, fetch=True)

    return jsonify({
        'por_estado': estado_result or [],
        'por_tipo': tipo_result or [],
        'por_area': area_result or [],
        'usuarios_activos': usuarios_result[0]['total'] if usuarios_result else 0
    }), 200

# ==================== ERROR HANDLERS ====================

@app.errorhandler(404)
def not_found(error):
    return jsonify({'error': 'Ruta no encontrada'}), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({'error': 'Error interno del servidor'}), 500

# ==================== MAIN ====================

if __name__ == '__main__':
    app.run(debug=True, host='localhost', port=5000)