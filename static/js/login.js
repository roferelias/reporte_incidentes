const LoginUI = {
  init() {
    const loginForm = document.getElementById("loginForm");
    const loginError = document.getElementById("loginError");

    if (loginForm) {
      loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        this.login();
      });
    }

    // Limpiar error al escribir
    const inputs = document.querySelectorAll("input, select");
    inputs.forEach((input) => {
      input.addEventListener("focus", () => {
        if (loginError) loginError.textContent = "";
      });
    });
  },

  login() {
    const rol = document.getElementById("rol").value;
    const matricula = document.getElementById("matricula").value;
    const password = document.getElementById("password").value;
    const loginError = document.getElementById("loginError");

    // Validar campos
    if (!rol || !matricula || !password) {
      this.showError("Por favor completa todos los campos");
      return;
    }

    // Mostrar loading
    const btn = document.querySelector('button[type="submit"]');
    const btnText = btn.textContent;
    btn.textContent = "Autenticando...";
    btn.disabled = true;

    // Realizar login
    fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ matricula, password, rol }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          // Guardar usuario en sessionStorage
          sessionStorage.setItem("user", JSON.stringify(data.user));

          // Si es el primer ingreso, forzar cambio de contraseña antes de entrar
          setTimeout(() => {
            if (data.primer_login) {
              window.location.href = "/cambiar-contrasena";
              return;
            }
            if (rol === "admin") window.location.href = "/admin";
            else if (rol === "estudiante") window.location.href = "/estudiante";
            else if (rol === "docente") window.location.href = "/docente";
            else if (rol === "mantenimiento")
              window.location.href = "/mantenimiento";
          }, 500);
        } else {
          this.showError(data.error || "Error en la autenticación");
          btn.textContent = btnText;
          btn.disabled = false;
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError(
          "Error de conexión. Verifica que el servidor esté activo.",
        );
        btn.textContent = btnText;
        btn.disabled = false;
      });
  },

  showError(msg) {
    const loginError = document.getElementById("loginError");
    if (loginError) {
      loginError.textContent = msg;
      loginError.style.display = "block";
    }
  },
};

document.addEventListener("DOMContentLoaded", () => LoginUI.init());
