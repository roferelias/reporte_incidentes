const CambiarContrasenaUI = {
  user: null,

  init() {
    const userData = sessionStorage.getItem("user");
    if (!userData) {
      window.location.href = "/";
      return;
    }
    this.user = JSON.parse(userData);

    document.getElementById("cambiarForm").addEventListener("submit", (e) => {
      e.preventDefault();
      this.cambiarPassword();
    });
  },

  cambiarPassword() {
    const errorDiv = document.getElementById("cambiarError");
    errorDiv.style.display = "none";

    const actual = document.getElementById("password_actual").value;
    const nuevo = document.getElementById("password_nuevo").value;
    const confirmar = document.getElementById("password_confirmar").value;

    if (nuevo !== confirmar) {
      errorDiv.textContent = "Las contraseñas nuevas no coinciden";
      errorDiv.style.display = "block";
      return;
    }

    if (nuevo.length < 6) {
      errorDiv.textContent = "La contraseña debe tener al menos 6 caracteres";
      errorDiv.style.display = "block";
      return;
    }

    const btn = document.querySelector('#cambiarForm button[type="submit"]');
    const btnText = btn.textContent;
    btn.textContent = "Guardando...";
    btn.disabled = true;

    fetch("/api/cambiar-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        password_actual: actual,
        password_nuevo: nuevo,
      }),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (ok && data.success) {
          this.user.primer_login = false;
          sessionStorage.setItem("user", JSON.stringify(this.user));
          this.redirigirSegunRol();
        } else {
          errorDiv.textContent = data.error || "Error al cambiar la contraseña";
          errorDiv.style.display = "block";
          btn.textContent = btnText;
          btn.disabled = false;
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        errorDiv.textContent = "Error de conexión con el servidor";
        errorDiv.style.display = "block";
        btn.textContent = btnText;
        btn.disabled = false;
      });
  },

  redirigirSegunRol() {
    const rutas = {
      admin: "/admin",
      estudiante: "/estudiante",
      docente: "/docente",
      mantenimiento: "/mantenimiento",
    };
    window.location.href = rutas[this.user.rol] || "/";
  },
};

document.addEventListener("DOMContentLoaded", () => CambiarContrasenaUI.init());
