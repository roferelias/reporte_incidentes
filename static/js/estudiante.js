const EstudianteUI = {
  currentPage: "dashboard",
  user: null,
  tipos: [],
  ubicaciones: [],

  init() {
    // Verificar autenticación
    const userData = sessionStorage.getItem("user");
    if (!userData) {
      window.location.href = "/";
      return;
    }

    this.user = JSON.parse(userData);

    // Mostrar nombre usuario
    document.getElementById("userName").textContent =
      `${this.user.nombre} ${this.user.apellido}`;

    document.getElementById("welcomeName").textContent = this.user.nombre;

    // Listeners para navegación
    document.querySelectorAll(".sidebar-menu a").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const page = link.getAttribute("data-page");
        this.goto(page);
      });
    });

    // Listener logout
    const logoutBtn = document.querySelector(".btn-logout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => this.logout());
    }

    // Listener formulario reportar
    const reportarForm = document.getElementById("reportarForm");
    if (reportarForm) {
      reportarForm.addEventListener("submit", (e) => {
        e.preventDefault();
        this.createReporte();
      });
    }

    // Cargar datos iniciales
    this.loadDashboard();
  },

  goto(page) {
    this.currentPage = page;

    // Ocultar todas las páginas
    document.querySelectorAll('[id$="-page"]').forEach((el) => {
      el.style.display = "none";
    });

    // Mostrar página seleccionada
    const pageEl = document.getElementById(page + "-page");
    if (pageEl) pageEl.style.display = "block";

    // Actualizar sidebar activo
    document.querySelectorAll(".sidebar-menu a").forEach((a) => {
      a.classList.remove("active");
    });
    document.querySelector(`[data-page="${page}"]`)?.classList.add("active");

    // Cargar datos según página
    if (page === "dashboard") this.loadDashboard();
    else if (page === "perfil") this.loadPerfil();
    else if (page === "reportar") this.loadReportarForm();
    else if (page === "misReportes") this.loadMisReportes();
  },

  logout() {
    fetch("/api/logout", {
      method: "POST",
      credentials: "include",
    })
      .then(() => {
        sessionStorage.clear();
        window.location.href = "/";
      })
      .catch((err) => {
        console.error("Error:", err);
        sessionStorage.clear();
        window.location.href = "/";
      });
  },

  // ==================== DASHBOARD ====================

  loadDashboard() {
    fetch("/api/incidencias", {
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.incidencias) {
          const pending = data.incidencias.filter(
            (i) => i.estado === "pendiente",
          ).length;
          const review = data.incidencias.filter(
            (i) => i.estado === "en_revision",
          ).length;
          const resolved = data.incidencias.filter(
            (i) => i.estado === "resuelto",
          ).length;

          document.getElementById("statPending").textContent = pending;
          document.getElementById("statReview").textContent = review;
          document.getElementById("statResolved").textContent = resolved;
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar dashboard");
      });
  },

  // ==================== PERFIL ====================

  loadPerfil() {
    const perfilForm = document.getElementById("perfilForm");
    if (!perfilForm) return;

    perfilForm.innerHTML =
      '<p style="text-align: center; color: #999; padding: 20px;">Cargando perfil...</p>';

    fetch("/api/perfil", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        if (!data.perfil) {
          perfilForm.innerHTML =
            '<p style="text-align: center; color: #999; padding: 20px;">No se pudo cargar el perfil</p>';
          return;
        }

        const p = data.perfil;
        perfilForm.innerHTML = "";

        const fields = [
          { label: "Matrícula", value: p.matricula },
          { label: "Nombre", value: p.nombre },
          { label: "Apellido", value: p.apellido },
          { label: "Email", value: p.email },
          { label: "Cédula de Identidad (CI)", value: p.ci },
          { label: "Número de Celular", value: p.numero_celular },
          { label: "Dirección", value: p.direccion },
          {
            label: "Fecha de Nacimiento",
            value: p.fecha_nacimiento
              ? new Date(p.fecha_nacimiento).toLocaleDateString()
              : "",
          },
          { label: "Carrera", value: p.carrera },
        ];

        fields.forEach((field) => {
          const div = document.createElement("div");
          div.className = "form-group";

          const label = document.createElement("label");
          label.textContent = field.label;

          const input = document.createElement("input");
          input.type = "text";
          input.value = field.value || "";
          input.readOnly = true;

          div.appendChild(label);
          div.appendChild(input);
          perfilForm.appendChild(div);
        });
      })
      .catch((err) => {
        console.error("Error:", err);
        perfilForm.innerHTML =
          '<p style="text-align: center; color: #999; padding: 20px;">Error al cargar el perfil</p>';
      });
  },

  // ==================== TIPOS E UBICACIONES ====================

  cargarTiposYUbicaciones() {
    return Promise.all([
      fetch("/api/tipos-incidencia", { credentials: "include" }).then((res) =>
        res.json(),
      ),
      fetch("/api/ubicaciones", { credentials: "include" }).then((res) =>
        res.json(),
      ),
    ]).then(([tiposData, ubicacionesData]) => {
      this.tipos = tiposData.tipos || [];
      this.ubicaciones = ubicacionesData.ubicaciones || [];
    });
  },

  // ==================== REPORTAR ====================

  loadReportarForm() {
    const tipoSelect = document.getElementById("tipoIncidencia");
    const ubicacionSelect = document.getElementById("ubicacion");
    if (!tipoSelect || !ubicacionSelect) return;

    this.cargarTiposYUbicaciones()
      .then(() => {
        tipoSelect.innerHTML =
          '<option value="">-- Selecciona tipo --</option>';
        this.tipos.forEach((tipo) => {
          const option = document.createElement("option");
          option.value = tipo.id;
          option.textContent =
            tipo.nombre.length > 32
              ? tipo.nombre.substring(0, 32) + "…"
              : tipo.nombre;
          tipoSelect.appendChild(option);
        });

        ubicacionSelect.innerHTML =
          '<option value="">-- Selecciona ubicación --</option>';

        const grupos = [
          { tipo: "aula", etiqueta: "Aulas" },
          { tipo: "laboratorio", etiqueta: "Laboratorios" },
          { tipo: "sanitario", etiqueta: "Sanitarios" },
        ];

        grupos.forEach((grupo) => {
          const ubicacionesDelGrupo = this.ubicaciones.filter(
            (u) => u.tipo === grupo.tipo,
          );
          if (ubicacionesDelGrupo.length === 0) return;

          const optgroup = document.createElement("optgroup");
          optgroup.label = grupo.etiqueta;

          ubicacionesDelGrupo.forEach((u) => {
            const option = document.createElement("option");
            option.value = u.id;
            const nombreUb =
              u.nombre.length > 22 ? u.nombre.substring(0, 22) + "…" : u.nombre;
            option.textContent = `${nombreUb} (Piso ${u.piso})`;
            optgroup.appendChild(option);
          });

          ubicacionSelect.appendChild(optgroup);
        });
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar el formulario de reporte");
      });
  },

  createReporte() {
    const tipoId = document.getElementById("tipoIncidencia").value;
    const ubicacionId = document.getElementById("ubicacion").value;
    const descripcion = document.getElementById("descripcion").value;

    if (!tipoId || !descripcion) {
      this.showError("Por favor completa todos los campos");
      return;
    }

    const btn = document.querySelector("#reportarForm button");
    const btnText = btn.textContent;
    btn.textContent = "Enviando...";
    btn.disabled = true;

    fetch("/api/incidencias", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        id_tipo: parseInt(tipoId),
        id_ubicacion: ubicacionId ? parseInt(ubicacionId) : null,
        descripcion: descripcion,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.showSuccess("Incidencia reportada correctamente");
          document.getElementById("reportarForm").reset();
          setTimeout(() => this.goto("misReportes"), 1000);
        } else {
          this.showError(data.error || "Error al crear incidencia");
        }
        btn.textContent = btnText;
        btn.disabled = false;
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
        btn.textContent = btnText;
        btn.disabled = false;
      });
  },

  // ==================== MIS REPORTES ====================

  loadMisReportes() {
    const container = document.getElementById("misReportes-page");
    const table = document.getElementById("reportesTable");
    const sinReportes = document.getElementById("sinReportes");

    fetch("/api/incidencias", {
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.incidencias && data.incidencias.length > 0) {
          // Mostrar tabla
          if (table) table.style.display = "table";
          if (sinReportes) sinReportes.style.display = "none";

          const tbody = document.getElementById("reportesTbody");
          tbody.innerHTML = "";

          data.incidencias.forEach((reporte) => {
            const row = document.createElement("tr");

            const idCell = document.createElement("td");
            idCell.textContent = reporte.id;
            row.appendChild(idCell);

            const tipoCell = document.createElement("td");
            tipoCell.textContent = reporte.tipo_nombre || "N/A";
            row.appendChild(tipoCell);

            const descCell = document.createElement("td");
            descCell.textContent = reporte.descripcion || "N/A";
            row.appendChild(descCell);

            const fechaCell = document.createElement("td");
            const fecha = new Date(reporte.fecha_creacion);
            fechaCell.textContent = fecha.toLocaleDateString();
            row.appendChild(fechaCell);

            const estadoCell = document.createElement("td");
            const badge = document.createElement("span");
            badge.className = "badge";

            if (reporte.estado === "pendiente") {
              badge.className += " badge-pending";
              badge.textContent = "Pendiente";
            } else if (reporte.estado === "en_revision") {
              badge.className += " badge-review";
              badge.textContent = "En Revisión";
            } else {
              badge.className += " badge-resolved";
              badge.textContent = "Resuelto";
            }

            estadoCell.appendChild(badge);
            row.appendChild(estadoCell);

            tbody.appendChild(row);
          });
        } else {
          // Mostrar mensaje sin reportes
          if (table) table.style.display = "none";
          if (sinReportes) sinReportes.style.display = "block";
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar reportes");
      });
  },

  // ==================== MENSAJES ====================

  showError(msg) {
    const content = document.querySelector(".content");
    if (!content) return;

    const alert = document.createElement("div");
    alert.className = "alert alert-error";
    alert.textContent = msg;
    content.prepend(alert);

    setTimeout(() => alert.remove(), 5000);
  },

  showSuccess(msg) {
    const content = document.querySelector(".content");
    if (!content) return;

    const alert = document.createElement("div");
    alert.className = "alert alert-success";
    alert.textContent = msg;
    content.prepend(alert);

    setTimeout(() => alert.remove(), 5000);
  },
};

document.addEventListener("DOMContentLoaded", () => EstudianteUI.init());
