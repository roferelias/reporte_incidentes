#!/usr/bin/env python3
"""
Script de prueba para verificar el login
EJECUTA ESTO EN TU CARPETA INCIDENCIAS
"""

from db_connection import execute_query

print("\n" + "=" * 70)
print("🔧 PRUEBA DE LOGIN - SISTEMA DE INCIDENCIAS")
print("=" * 70)

# Datos de prueba
matricula = "ADM001"
password = "admin123"
rol = "admin"

print(f"\n📋 Intentando login con:")
print(f"   Matrícula: {matricula}")
print(f"   Rol: {rol}")
print(f"   Contraseña: {password}")

# ============================================================
# PASO 1: Verificar conexión a BD
# ============================================================
print(f"\n[PASO 1] Verificando conexión a BD...")
test_query = "SELECT 1"
test_result = execute_query(test_query, fetch=True)
if test_result:
    print(f"   ✅ Conexión a BD: OK")
else:
    print(f"   ❌ Conexión a BD: FALLÓ")
    print(f"   Verifica que MySQL esté corriendo en puerto 3308")
    exit(1)

# ============================================================
# PASO 2: Buscar usuario
# ============================================================
print(f"\n[PASO 2] Buscando usuario en BD...")
query = "SELECT id, nombre, apellido, email, matricula, rol, primer_login, activo FROM usuarios WHERE matricula = %s AND rol = %s"
user = execute_query(query, (matricula, rol), fetch=True)

if not user:
    print(f"   ❌ Usuario NO ENCONTRADO")
    print(f"\n   Usuarios disponibles en BD:")
    query_all = "SELECT id, matricula, nombre, rol, activo FROM usuarios ORDER BY matricula"
    all_users = execute_query(query_all, fetch=True)
    if all_users:
        for u in all_users:
            print(f"      - {u['matricula']:10} | {u['nombre']:15} | Rol: {u['rol']:12} | Activo: {u['activo']}")
    else:
        print(f"      ⚠️  No hay usuarios en la BD")
    exit(1)

user = user[0]
print(f"   ✅ Usuario encontrado!")
print(f"      ID: {user['id']}")
print(f"      Nombre: {user['nombre']} {user['apellido']}")
print(f"      Email: {user['email']}")
print(f"      Rol: {user['rol']}")
print(f"      Activo: {user['activo']}")
print(f"      Primer Login: {user['primer_login']}")

# Verificar activo
if not user['activo']:
    print(f"   ❌ Usuario DESACTIVADO")
    exit(1)

# ============================================================
# PASO 3: Verificar contraseña
# ============================================================
print(f"\n[PASO 3] Verificando contraseña...")
query_verify = "SELECT password FROM usuarios WHERE id = %s"
pwd_result = execute_query(query_verify, (user['id'],), fetch=True)

if not pwd_result:
    print(f"   ❌ No se encontró contraseña del usuario")
    exit(1)

pwd_stored = pwd_result[0]['password']
print(f"   Contraseña en BD: '{pwd_stored}'")
print(f"   Contraseña ingresada: '{password}'")

if pwd_stored == password:
    print(f"   ✅ ¡CONTRASEÑA CORRECTA!")
else:
    print(f"   ❌ ¡CONTRASEÑA INCORRECTA!")
    print(f"\n   🔍 Análisis:")
    print(f"      Longitud en BD: {len(pwd_stored)}")
    print(f"      Longitud ingresada: {len(password)}")
    exit(1)

# ============================================================
# RESULTADO
# ============================================================
print(f"\n" + "=" * 70)
print(f"✅ LOGIN EXITOSO")
print(f"=" * 70)
print(f"\nEl usuario debería ingresar correctamente al sistema.")
print(f"Si aún falla, el problema está en el código de login.js o app.py\n")
