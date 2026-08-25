import mysql.connector
from mysql.connector import Error

# Configuración de conexión a BD
DB_CONFIG = {
    "host": "localhost",
    "user": "root",
    "password": "admin123",
    "database": "sistema_incidencias",
    "port": 3308
}

def get_db_connection():
    """
    Obtiene una conexión a la base de datos.
    Retorna: conexión o None si falla
    """
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        return conn
    except Error as err:
        print(f"❌ Error al conectar a la BD: {err}")
        return None

def close_db_connection(conn):
    """
    Cierra la conexión a la base de datos.
    """
    if conn:
        try:
            conn.close()
        except Error as err:
            print(f"❌ Error al cerrar conexión: {err}")

def execute_query(query, params=None, fetch=False, return_id=False):
    """
    Ejecuta una consulta en la BD.
    
    Args:
        query: Consulta SQL a ejecutar
        params: Parámetros para la consulta (tuple)
        fetch: True para SELECT, False para INSERT/UPDATE/DELETE
        return_id: True para que un INSERT devuelva el id autogenerado (lastrowid)
    
    Returns:
        Para SELECT: lista de diccionarios
        Para INSERT con return_id=True: el id autogenerado
        Para INSERT/UPDATE/DELETE: número de filas afectadas
        None si hay error
    """
    conn = get_db_connection()
    if not conn:
        return None
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        if params:
            cursor.execute(query, params)
        else:
            cursor.execute(query)
        
        if fetch:
            result = cursor.fetchall()
        elif return_id:
            conn.commit()
            result = cursor.lastrowid
        else:
            conn.commit()
            result = cursor.rowcount
        
        cursor.close()
        return result
    
    except Error as err:
        print(f"❌ Error en consulta: {err}")
        return None
    
    finally:
        close_db_connection(conn)

if __name__ == "__main__":
    try:
        conn = get_db_connection()
        if conn:
            print("✅ Conexión exitosa a la base de datos!")
            conn.close()
        else:
            print("❌ No se pudo conectar a la BD")
    except Exception as err:
        print(f"❌ Error: {err}")