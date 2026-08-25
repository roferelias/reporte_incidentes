const AdminUI = {
  currentPage: "dashboard",
  user: null,
  aulaActual: null,
  laboratorioActual: null,
  sanitarioActual: null,
  areaActual: null,
  tipoActual: null,
  todasIncidencias: [],
  todosUsuarios: [],
  usuarioEditandoId: null,

  init() {
    // Verificar autenticación
    const userData = sessionStorage.getItem("user");
    if (!userData) {
      window.location.href = "/";
      return;
    }

    this.user = JSON.parse(userData);

    if (this.user.rol !== "admin") {
      window.location.href = "/";
      return;
    }

    document.getElementById("userName").textContent =
      `${this.user.nombre} ${this.user.apellido}`;

    // Listeners de formularios
    document
      .getElementById("tipoUsuario")
      .addEventListener("change", () => this.cambiarTipoUsuario());

    document
      .getElementById("crearUsuarioForm")
      .addEventListener("submit", (e) => {
        e.preventDefault();
        this.crearUsuario();
      });

    document.getElementById("aulaForm").addEventListener("submit", (e) => {
      e.preventDefault();
      this.saveAula();
    });

    document
      .getElementById("laboratorioForm")
      .addEventListener("submit", (e) => {
        e.preventDefault();
        this.saveLaboratorio();
      });

    document.getElementById("sanitarioForm").addEventListener("submit", (e) => {
      e.preventDefault();
      this.saveSanitario();
    });

    document.getElementById("areaForm").addEventListener("submit", (e) => {
      e.preventDefault();
      this.saveArea();
    });

    document.getElementById("tipoForm").addEventListener("submit", (e) => {
      e.preventDefault();
      this.saveTipo();
    });

    document
      .getElementById("editarUsuarioForm")
      .addEventListener("submit", (e) => {
        e.preventDefault();
        this.saveEditarUsuario();
      });

    this.loadDashboard();
  },

  goto(page) {
    this.currentPage = page;

    document
      .querySelectorAll('[id$="-page"]')
      .forEach((el) => (el.style.display = "none"));
    const pageEl = document.getElementById(page + "-page");
    if (pageEl) pageEl.style.display = "block";

    document
      .querySelectorAll(".sidebar-menu a")
      .forEach((a) => a.classList.remove("active"));
    document.querySelector(`[data-page="${page}"]`)?.classList.add("active");

    if (page === "dashboard") this.loadDashboard();
    else if (page === "crear-usuario") {
      /* nada que cargar, es solo el formulario */
    } else if (page === "usuarios") this.loadUsuariosPage();
    else if (page === "aulas") this.loadAulas();
    else if (page === "laboratorios") this.loadLaboratorios();
    else if (page === "sanitarios") this.loadSanitarios();
    else if (page === "areas") this.loadAreas();
    else if (page === "relacion-incidencias") this.loadTiposIncidencia();
    else if (page === "historial") this.inicializarFiltrosHistorial();
    else if (page === "estadisticas") this.loadEstadisticas();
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
    Promise.all([
      fetch("/api/ubicaciones", { credentials: "include" }).then((res) =>
        res.json(),
      ),
      fetch("/api/areas", { credentials: "include" }).then((res) => res.json()),
    ])
      .then(([ubicacionesData, areasData]) => {
        const ubicaciones = ubicacionesData.ubicaciones || [];
        const areas = areasData.areas || [];

        document.getElementById("statAulas").textContent = ubicaciones.filter(
          (u) => u.tipo === "aula",
        ).length;
        document.getElementById("statLaboratorios").textContent =
          ubicaciones.filter((u) => u.tipo === "laboratorio").length;
        document.getElementById("statAreas").textContent = areas.length;
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar el dashboard");
      });
  },

  // ==================== CREAR USUARIO ====================

  cambiarTipoUsuario() {
    const tipo = document.getElementById("tipoUsuario").value;
    const carreraGroup = document.getElementById("carreraGroup");
    const carreraLabel = document.getElementById("carreraLabel");
    const carreraInput = document.getElementById("carrera");

    if (tipo === "estudiante") {
      carreraGroup.style.display = "block";
      carreraLabel.textContent = "Carrera";
      carreraInput.placeholder = "Ej: Ingeniería en Sistemas";
      carreraInput.required = true;
    } else if (tipo === "docente") {
      carreraGroup.style.display = "block";
      carreraLabel.textContent = "¿A qué Facultad presta servicios?";
      carreraInput.placeholder = "Ej: Facultad de Salud";
      carreraInput.required = true;
    } else {
      carreraGroup.style.display = "none";
      carreraInput.required = false;
      carreraInput.value = "";
    }
  },

  crearUsuario() {
    const errorDiv = document.getElementById("crearUsuarioError");
    const exitoDiv = document.getElementById("crearUsuarioExito");
    errorDiv.style.display = "none";
    exitoDiv.style.display = "none";

    const rol = document.getElementById("tipoUsuario").value;

    if (!rol) {
      errorDiv.textContent = "Selecciona el tipo de usuario";
      errorDiv.style.display = "block";
      return;
    }

    const payload = {
      rol,
      ci: document.getElementById("ci").value,
      nombre: document.getElementById("nombre").value,
      apellido: document.getElementById("apellido").value,
      email: document.getElementById("email").value,
      numero_celular: document.getElementById("numero_celular").value,
      direccion: document.getElementById("direccion").value,
      fecha_nacimiento: document.getElementById("fecha_nacimiento").value,
      carrera: document.getElementById("carrera").value,
    };

    fetch("/api/admin/crear-usuario", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (ok && data.success) {
          exitoDiv.innerHTML = `
            Usuario creado correctamente.<br>
            <strong>Matrícula:</strong> ${data.usuario.matricula}<br>
            <strong>Contraseña temporal:</strong> ${data.usuario.password_temporal}<br>
            <small>Compartí estos datos con el usuario. Se le pedirá cambiar la contraseña en su primer ingreso.</small>
          `;
          exitoDiv.style.display = "block";

          document.getElementById("crearUsuarioForm").reset();
          document.getElementById("carreraGroup").style.display = "none";
        } else {
          errorDiv.textContent = data.error || "Error al crear usuario";
          errorDiv.style.display = "block";
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        errorDiv.textContent = "Error de conexión con el servidor";
        errorDiv.style.display = "block";
      });
  },

  loadUsuariosPage() {
    const container = document.getElementById("usuariosListContainer");

    fetch("/api/admin/usuarios", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        this.todosUsuarios = (data.usuarios || []).filter(
          (u) => u.rol === "estudiante" || u.rol === "docente",
        );
        this.filtrarUsuarios();
      })
      .catch((err) => {
        console.error("Error:", err);
        container.innerHTML =
          '<p style="text-align: center; color: #999; padding: 30px;">Error al cargar usuarios</p>';
      });
  },

  filtrarUsuarios() {
    const filtro = document.getElementById("filtroRolUsuario").value;
    const container = document.getElementById("usuariosListContainer");
    const usuarios = (this.todosUsuarios || []).filter(
      (u) => filtro === "todos" || u.rol === filtro,
    );
    this.renderUsuarios(usuarios, container);
  },

  renderUsuarios(usuarios, container) {
    container.innerHTML = "";

    if (usuarios.length === 0) {
      const p = document.createElement("p");
      p.style.cssText = "text-align: center; color: #999; padding: 30px;";
      p.textContent = "No hay usuarios para mostrar";
      container.appendChild(p);
      return;
    }

    const table = document.createElement("table");
    table.className = "table";

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    ["Matrícula", "Nombre", "Email", "Rol", "Estado", "Acción"].forEach((h) => {
      const th = document.createElement("th");
      th.textContent = h;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");

    usuarios.forEach((u) => {
      const row = document.createElement("tr");

      const matCell = document.createElement("td");
      matCell.textContent = u.matricula;
      row.appendChild(matCell);

      const nombreCell = document.createElement("td");
      nombreCell.textContent = `${u.nombre} ${u.apellido}`;
      row.appendChild(nombreCell);

      const emailCell = document.createElement("td");
      emailCell.textContent = u.email;
      row.appendChild(emailCell);

      const rolCell = document.createElement("td");
      rolCell.textContent = u.rol === "estudiante" ? "Estudiante" : "Docente";
      row.appendChild(rolCell);

      const estadoCell = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = u.activo
        ? "badge badge-resolved"
        : "badge badge-pending";
      badge.textContent = u.activo ? "Activo" : "Inactivo";
      estadoCell.appendChild(badge);
      row.appendChild(estadoCell);

      const accionCell = document.createElement("td");
      accionCell.style.display = "flex";
      accionCell.style.gap = "6px";

      const btnEdit = document.createElement("button");
      btnEdit.className = "btn btn-primary btn-small";
      btnEdit.textContent = "✏️ Editar";
      btnEdit.onclick = () => this.openEditarUsuarioModal(u);
      accionCell.appendChild(btnEdit);

      const btn = document.createElement("button");
      btn.className = u.activo
        ? "btn btn-danger btn-small"
        : "btn btn-success btn-small";
      btn.textContent = u.activo ? "Desactivar" : "Activar";
      btn.onclick = () => this.toggleUsuario(u.id, u.activo);
      accionCell.appendChild(btn);
      row.appendChild(accionCell);

      tbody.appendChild(row);
    });

    table.appendChild(tbody);
    container.appendChild(table);
  },

  toggleUsuario(id, activoActual) {
    const url = activoActual
      ? `/api/admin/usuarios/${id}`
      : `/api/admin/usuarios/${id}/activar`;
    const method = activoActual ? "DELETE" : "PUT";

    fetch(url, { method, credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.showSuccess(
            activoActual ? "Usuario desactivado" : "Usuario activado",
          );
          this.loadUsuariosPage();
        } else {
          this.showError(data.error || "Error al actualizar usuario");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
      });
  },

  // ==================== AULAS ====================

  openAulaModal() {
    this.aulaActual = null;
    document.getElementById("aulaModalTitle").textContent = "Nueva Aula";
    document.getElementById("aulaForm").reset();
    document.getElementById("aulaModal").classList.add("show");
  },

  closeAulaModal() {
    document.getElementById("aulaModal").classList.remove("show");
  },

  saveAula() {
    const payload = {
      nombre: document.getElementById("aulaName").value,
      piso: parseInt(document.getElementById("aulaPiso").value),
      capacidad: parseInt(document.getElementById("aulaCapacidad").value),
      cantidad_pcs: parseInt(document.getElementById("aulaPCs").value),
      cantidad_luces: parseInt(document.getElementById("aulaLuces").value),
      cantidad_proyectores: parseInt(
        document.getElementById("aulaProyectores").value,
      ),
    };

    const url = this.aulaActual
      ? `/api/admin/aulas/${this.aulaActual.id}`
      : "/api/admin/aulas";
    const method = this.aulaActual ? "PUT" : "POST";

    fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.closeAulaModal();
          this.loadAulas();
          this.loadDashboard();
        } else {
          this.showError(data.error || "Error al guardar el aula");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
      });
  },

  loadAulas() {
    const container = document.getElementById("aulasContainer");

    fetch("/api/ubicaciones?tipo=aula", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        const aulas = data.ubicaciones || [];
        container.innerHTML = "";

        if (aulas.length === 0) {
          const p = document.createElement("p");
          p.style.cssText = "text-align: center; color: #999; padding: 30px;";
          p.textContent = "No hay aulas creadas";
          container.appendChild(p);
          return;
        }

        aulas.forEach((aula) =>
          this.crearCardUbicacion(container, aula, "aula"),
        );
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar aulas");
      });
  },

  editAula(aula) {
    this.aulaActual = aula;
    document.getElementById("aulaModalTitle").textContent =
      `Editar: ${aula.nombre}`;
    document.getElementById("aulaName").value = aula.nombre;
    document.getElementById("aulaPiso").value = aula.piso;
    document.getElementById("aulaCapacidad").value = aula.capacidad || 40;
    document.getElementById("aulaPCs").value = aula.cantidad_pcs || 0;
    document.getElementById("aulaLuces").value = aula.cantidad_luces || 0;
    document.getElementById("aulaProyectores").value =
      aula.cantidad_proyectores || 0;
    document.getElementById("aulaModal").classList.add("show");
  },

  deleteAula(id) {
    if (!confirm("¿Eliminar aula?")) return;

    fetch(`/api/admin/aulas/${id}`, {
      method: "DELETE",
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.loadAulas();
          this.loadDashboard();
        } else {
          this.showError(data.error || "Error al eliminar el aula");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
      });
  },

  // ==================== LABORATORIOS ====================

  openLaboratorioModal() {
    this.laboratorioActual = null;
    document.getElementById("laboratorioModalTitle").textContent =
      "Nuevo Laboratorio";
    document.getElementById("laboratorioForm").reset();
    document.getElementById("laboratorioModal").classList.add("show");
  },

  closeLaboratorioModal() {
    document.getElementById("laboratorioModal").classList.remove("show");
  },

  saveLaboratorio() {
    const payload = {
      nombre: document.getElementById("laboratorioName").value,
      piso: parseInt(document.getElementById("laboratorioPiso").value),
      capacidad: parseInt(
        document.getElementById("laboratorioCapacidad").value,
      ),
      cantidad_pcs: parseInt(document.getElementById("laboratorioPCs").value),
      cantidad_luces: parseInt(
        document.getElementById("laboratorioLuces").value,
      ),
      cantidad_proyectores: parseInt(
        document.getElementById("laboratorioProyectores").value,
      ),
    };

    const url = this.laboratorioActual
      ? `/api/admin/laboratorios/${this.laboratorioActual.id}`
      : "/api/admin/laboratorios";
    const method = this.laboratorioActual ? "PUT" : "POST";

    fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.closeLaboratorioModal();
          this.loadLaboratorios();
          this.loadDashboard();
        } else {
          this.showError(data.error || "Error al guardar el laboratorio");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
      });
  },

  loadLaboratorios() {
    const container = document.getElementById("laboratoriosContainer");

    fetch("/api/ubicaciones?tipo=laboratorio", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        const laboratorios = data.ubicaciones || [];
        container.innerHTML = "";

        if (laboratorios.length === 0) {
          const p = document.createElement("p");
          p.style.cssText = "text-align: center; color: #999; padding: 30px;";
          p.textContent = "No hay laboratorios creados";
          container.appendChild(p);
          return;
        }

        laboratorios.forEach((lab) =>
          this.crearCardUbicacion(container, lab, "laboratorio"),
        );
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar laboratorios");
      });
  },

  editLaboratorio(laboratorio) {
    this.laboratorioActual = laboratorio;
    document.getElementById("laboratorioModalTitle").textContent =
      `Editar: ${laboratorio.nombre}`;
    document.getElementById("laboratorioName").value = laboratorio.nombre;
    document.getElementById("laboratorioPiso").value = laboratorio.piso;
    document.getElementById("laboratorioCapacidad").value =
      laboratorio.capacidad || 30;
    document.getElementById("laboratorioPCs").value =
      laboratorio.cantidad_pcs || 0;
    document.getElementById("laboratorioLuces").value =
      laboratorio.cantidad_luces || 0;
    document.getElementById("laboratorioProyectores").value =
      laboratorio.cantidad_proyectores || 0;
    document.getElementById("laboratorioModal").classList.add("show");
  },

  deleteLaboratorio(id) {
    if (!confirm("¿Eliminar laboratorio?")) return;

    fetch(`/api/admin/laboratorios/${id}`, {
      method: "DELETE",
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.loadLaboratorios();
          this.loadDashboard();
        } else {
          this.showError(data.error || "Error al eliminar el laboratorio");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
      });
  },

  // ==================== SANITARIOS ====================

  openSanitarioModal() {
    this.sanitarioActual = null;
    document.getElementById("sanitarioModalTitle").textContent =
      "Nuevo Sanitario";
    document.getElementById("sanitarioForm").reset();
    document.getElementById("sanitarioModal").classList.add("show");
  },

  closeSanitarioModal() {
    document.getElementById("sanitarioModal").classList.remove("show");
  },

  saveSanitario() {
    const payload = {
      piso: parseInt(document.getElementById("sanitarioPiso").value),
    };

    const url = this.sanitarioActual
      ? `/api/admin/sanitarios/${this.sanitarioActual.id}`
      : "/api/admin/sanitarios";
    const method = this.sanitarioActual ? "PUT" : "POST";

    fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.closeSanitarioModal();
          this.loadSanitarios();
        } else {
          this.showError(data.error || "Error al guardar el sanitario");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
      });
  },

  loadSanitarios() {
    const container = document.getElementById("sanitariosContainer");

    fetch("/api/ubicaciones?tipo=sanitario", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        const sanitarios = data.ubicaciones || [];
        container.innerHTML = "";

        if (sanitarios.length === 0) {
          const p = document.createElement("p");
          p.style.cssText = "text-align: center; color: #999; padding: 30px;";
          p.textContent = "No hay sanitarios registrados";
          container.appendChild(p);
          return;
        }

        sanitarios.forEach((sanitario) => {
          const card = document.createElement("div");
          card.className = "card";
          card.style.marginBottom = "15px";

          const header = document.createElement("div");
          header.style.cssText =
            "display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;";

          const title = document.createElement("h3");
          title.style.cssText = "color: var(--azul-principal); margin: 0;";
          title.textContent = sanitario.nombre || `Piso ${sanitario.piso}`;

          header.appendChild(title);
          card.appendChild(header);

          const btnGroup = document.createElement("div");
          btnGroup.style.cssText = "display: flex; gap: 10px;";

          const btnEdit = document.createElement("button");
          btnEdit.className = "btn btn-primary btn-small";
          btnEdit.textContent = "✏️ Editar";
          btnEdit.onclick = () => this.editSanitario(sanitario);

          const btnDelete = document.createElement("button");
          btnDelete.className = "btn btn-danger btn-small";
          btnDelete.textContent = "🗑️ Eliminar";
          btnDelete.onclick = () => this.deleteSanitario(sanitario.id);

          btnGroup.appendChild(btnEdit);
          btnGroup.appendChild(btnDelete);
          card.appendChild(btnGroup);

          container.appendChild(card);
        });
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar sanitarios");
      });
  },

  editSanitario(sanitario) {
    this.sanitarioActual = sanitario;
    document.getElementById("sanitarioModalTitle").textContent =
      `Editar Sanitario Piso ${sanitario.piso}`;
    document.getElementById("sanitarioPiso").value = sanitario.piso;
    document.getElementById("sanitarioModal").classList.add("show");
  },

  deleteSanitario(id) {
    if (!confirm("¿Eliminar sanitario?")) return;

    fetch(`/api/admin/sanitarios/${id}`, {
      method: "DELETE",
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.loadSanitarios();
        } else {
          this.showError(data.error || "Error al eliminar el sanitario");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
      });
  },

  // ==================== ÁREAS RESPONSABLES ====================

  openAreaModal() {
    this.areaActual = null;
    document.getElementById("areaModalTitle").textContent =
      "Nueva Área Responsable";
    document.getElementById("areaForm").reset();
    document.getElementById("areaModal").classList.add("show");
  },

  closeAreaModal() {
    document.getElementById("areaModal").classList.remove("show");
  },

  saveArea() {
    const payload = {
      nombre: document.getElementById("areaNombre").value,
      correo: document.getElementById("areaCorreo").value,
    };

    const url = this.areaActual
      ? `/api/admin/areas/${this.areaActual.id}`
      : "/api/admin/areas";
    const method = this.areaActual ? "PUT" : "POST";

    fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.closeAreaModal();
          this.loadAreas();
          this.loadDashboard();

          const exitoDiv = document.getElementById("areaExito");

          if (data.area && data.area.matricula) {
            exitoDiv.innerHTML = `
              Área creada correctamente.<br>
              <strong>Matrícula:</strong> ${data.area.matricula}<br>
              <strong>Contraseña temporal:</strong> ${data.area.password_temporal}<br>
              <small>Compartí estos datos con el responsable del área. Se le va a pedir cambiar la contraseña en su primer ingreso.</small>
            `;
            exitoDiv.style.display = "block";
          } else if (data.message) {
            this.showError(data.message);
          }
        } else {
          this.showError(data.error || "Error al guardar el área");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
      });
  },

  loadAreas() {
    const container = document.getElementById("areasContainer");

    fetch("/api/areas", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        const areas = data.areas || [];
        container.innerHTML = "";

        if (areas.length === 0) {
          const p = document.createElement("p");
          p.style.cssText = "text-align: center; color: #999; padding: 30px;";
          p.textContent = "No hay áreas responsables registradas";
          container.appendChild(p);
          return;
        }

        areas.forEach((area) => {
          const card = document.createElement("div");
          card.className = "card";
          card.style.marginBottom = "15px";

          const header = document.createElement("div");
          header.style.cssText =
            "display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;";

          const title = document.createElement("h3");
          title.style.cssText = "color: var(--azul-principal); margin: 0;";
          title.textContent = area.nombre;

          const correoSpan = document.createElement("span");
          correoSpan.style.cssText = "font-size: 12px; color: #999;";
          correoSpan.textContent = area.correo;

          header.appendChild(title);
          header.appendChild(correoSpan);
          card.appendChild(header);

          const accesoDiv = document.createElement("div");
          accesoDiv.style.cssText = "margin-bottom: 15px;";
          const accesoBadge = document.createElement("span");
          if (area.matricula) {
            accesoBadge.className = "badge badge-resolved";
            accesoBadge.textContent = `Acceso: ${area.matricula}`;
          } else {
            accesoBadge.className = "badge badge-pending";
            accesoBadge.textContent = "Sin cuenta de acceso";
          }
          accesoDiv.appendChild(accesoBadge);
          card.appendChild(accesoDiv);

          const btnGroup = document.createElement("div");
          btnGroup.style.cssText = "display: flex; gap: 10px;";

          const btnEdit = document.createElement("button");
          btnEdit.className = "btn btn-primary btn-small";
          btnEdit.textContent = "✏️ Editar";
          btnEdit.onclick = () => this.editArea(area);

          const btnDelete = document.createElement("button");
          btnDelete.className = "btn btn-danger btn-small";
          btnDelete.textContent = "🗑️ Eliminar";
          btnDelete.onclick = () => this.deleteArea(area.id);

          btnGroup.appendChild(btnEdit);
          btnGroup.appendChild(btnDelete);

          if (!area.matricula) {
            const btnGenerar = document.createElement("button");
            btnGenerar.className = "btn btn-success btn-small";
            btnGenerar.textContent = "🔑 Generar acceso";
            btnGenerar.onclick = () => this.generarAccesoArea(area.id);
            btnGroup.appendChild(btnGenerar);
          }

          card.appendChild(btnGroup);

          container.appendChild(card);
        });
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar áreas");
      });
  },

  generarAccesoArea(id) {
    fetch(`/api/admin/areas/${id}/generar-acceso`, {
      method: "POST",
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          const exitoDiv = document.getElementById("areaExito");
          exitoDiv.innerHTML = `
            Cuenta de acceso generada.<br>
            <strong>Matrícula:</strong> ${data.matricula}<br>
            <strong>Contraseña temporal:</strong> ${data.password_temporal}<br>
            <small>Compartí estos datos con el responsable del área.</small>
          `;
          exitoDiv.style.display = "block";
          this.loadAreas();
        } else {
          this.showError(data.error || "Error al generar el acceso");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
      });
  },

  editArea(area) {
    this.areaActual = area;
    document.getElementById("areaModalTitle").textContent =
      `Editar: ${area.nombre}`;
    document.getElementById("areaNombre").value = area.nombre;
    document.getElementById("areaCorreo").value = area.correo;
    document.getElementById("areaModal").classList.add("show");
  },

  deleteArea(id) {
    if (!confirm("¿Eliminar área responsable?")) return;

    fetch(`/api/admin/areas/${id}`, {
      method: "DELETE",
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.loadAreas();
          this.loadDashboard();
        } else {
          this.showError(data.error || "Error al eliminar el área");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
      });
  },

  // ==================== RELACIÓN DE INCIDENCIAS ====================

  openTipoModal() {
    this.tipoActual = null;
    document.getElementById("tipoModalTitle").textContent =
      "Nuevo Tipo de Incidencia";
    document.getElementById("tipoForm").reset();
    this.cargarAreasEnSelectTipo().then(() => {
      document.getElementById("tipoModal").classList.add("show");
    });
  },

  closeTipoModal() {
    document.getElementById("tipoModal").classList.remove("show");
  },

  cargarAreasEnSelectTipo() {
    return fetch("/api/areas", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        const select = document.getElementById("tipoArea");
        const valorPrevio = select.value;
        select.innerHTML = '<option value="">-- Selecciona --</option>';
        (data.areas || []).forEach((area) => {
          const option = document.createElement("option");
          option.value = area.id;
          option.textContent = area.nombre;
          select.appendChild(option);
        });
        select.value = valorPrevio;
      })
      .catch((err) => console.error("Error al cargar áreas:", err));
  },

  saveTipo() {
    const payload = {
      nombre: document.getElementById("tipoNombre").value,
      descripcion: document.getElementById("tipoDescripcion").value,
      categoria: document.getElementById("tipoCategoria").value,
      id_area_responsable: parseInt(document.getElementById("tipoArea").value),
    };

    const url = this.tipoActual
      ? `/api/admin/tipos-incidencia/${this.tipoActual.id}`
      : "/api/admin/tipos-incidencia";
    const method = this.tipoActual ? "PUT" : "POST";

    fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.closeTipoModal();
          this.loadTiposIncidencia();
        } else {
          this.showError(
            data.error || "Error al guardar el tipo de incidencia",
          );
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
      });
  },

  loadTiposIncidencia() {
    const container = document.getElementById("tiposIncidenciaContainer");

    fetch("/api/tipos-incidencia", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        const tipos = data.tipos || [];
        container.innerHTML = "";

        if (tipos.length === 0) {
          const p = document.createElement("p");
          p.style.cssText = "text-align: center; color: #999; padding: 30px;";
          p.textContent = "No hay tipos de incidencia registrados";
          container.appendChild(p);
          return;
        }

        const categoriasLabel = {
          informatica: "Informática",
          sanitario: "Sanitario",
          electricidad: "Electricidad",
        };

        tipos.forEach((tipo) => {
          const card = document.createElement("div");
          card.className = "card";
          card.style.marginBottom = "15px";

          const header = document.createElement("div");
          header.style.cssText =
            "display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;";

          const title = document.createElement("h3");
          title.style.cssText = "color: var(--azul-principal); margin: 0;";
          title.textContent = tipo.nombre;

          const catSpan = document.createElement("span");
          catSpan.style.cssText = "font-size: 12px; color: #999;";
          catSpan.textContent =
            categoriasLabel[tipo.categoria] || tipo.categoria;

          header.appendChild(title);
          header.appendChild(catSpan);
          card.appendChild(header);

          if (tipo.descripcion) {
            const desc = document.createElement("p");
            desc.style.cssText =
              "color: #666; font-size: 13px; margin-bottom: 10px;";
            desc.textContent = tipo.descripcion;
            card.appendChild(desc);
          }

          const areaDiv = document.createElement("div");
          areaDiv.style.cssText = "margin-bottom: 15px;";
          const badge = document.createElement("span");
          if (tipo.area_nombre) {
            badge.className = "badge badge-resolved";
            badge.textContent = `Área: ${tipo.area_nombre}`;
          } else {
            badge.className = "badge badge-pending";
            badge.textContent = "Sin área asignada";
          }
          areaDiv.appendChild(badge);
          card.appendChild(areaDiv);

          const btnGroup = document.createElement("div");
          btnGroup.style.cssText = "display: flex; gap: 10px;";

          const btnEdit = document.createElement("button");
          btnEdit.className = "btn btn-primary btn-small";
          btnEdit.textContent = "✏️ Editar";
          btnEdit.onclick = () => this.editTipo(tipo);

          const btnDelete = document.createElement("button");
          btnDelete.className = "btn btn-danger btn-small";
          btnDelete.textContent = "🗑️ Eliminar";
          btnDelete.onclick = () => this.deleteTipo(tipo.id);

          btnGroup.appendChild(btnEdit);
          btnGroup.appendChild(btnDelete);
          card.appendChild(btnGroup);

          container.appendChild(card);
        });
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar los tipos de incidencia");
      });
  },

  editTipo(tipo) {
    this.tipoActual = tipo;
    document.getElementById("tipoModalTitle").textContent =
      `Editar: ${tipo.nombre}`;
    document.getElementById("tipoNombre").value = tipo.nombre;
    document.getElementById("tipoDescripcion").value = tipo.descripcion || "";
    document.getElementById("tipoCategoria").value = tipo.categoria;

    this.cargarAreasEnSelectTipo().then(() => {
      document.getElementById("tipoArea").value =
        tipo.id_area_responsable || "";
      document.getElementById("tipoModal").classList.add("show");
    });
  },

  deleteTipo(id) {
    if (!confirm("¿Eliminar este tipo de incidencia?")) return;

    fetch(`/api/admin/tipos-incidencia/${id}`, {
      method: "DELETE",
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.loadTiposIncidencia();
        } else {
          this.showError(
            data.error || "Error al eliminar el tipo de incidencia",
          );
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
      });
  },

  // ==================== HISTORIAL DE REPORTES ====================

  inicializarFiltrosHistorial() {
    Promise.all([
      fetch("/api/incidencias", { credentials: "include" }).then((r) =>
        r.json(),
      ),
      fetch("/api/tipos-incidencia", { credentials: "include" }).then((r) =>
        r.json(),
      ),
      fetch("/api/areas", { credentials: "include" }).then((r) => r.json()),
    ])
      .then(([incData, tiposData, areasData]) => {
        this.todasIncidencias = incData.incidencias || [];

        // Poblar select de años
        const anos = new Set();
        const ahora = new Date();
        for (let i = 0; i < 5; i++) anos.add(ahora.getFullYear() - i);
        this.todasIncidencias.forEach((inc) => {
          if (inc.fecha_creacion)
            anos.add(new Date(inc.fecha_creacion).getFullYear());
        });
        const selectAno = document.getElementById("filtroAno");
        const valorPrevio = selectAno.value;
        selectAno.innerHTML = '<option value="">-- Selecciona año --</option>';
        Array.from(anos)
          .sort((a, b) => b - a)
          .forEach((ano) => {
            const opt = document.createElement("option");
            opt.value = ano;
            opt.textContent = ano;
            selectAno.appendChild(opt);
          });
        selectAno.value = valorPrevio;

        // Poblar select de tipos
        const selectTipo = document.getElementById("filtroTipoHistorial");
        selectTipo.innerHTML = '<option value="">Todos</option>';
        (tiposData.tipos || []).forEach((t) => {
          const opt = document.createElement("option");
          opt.value = t.id;
          opt.textContent = t.nombre;
          selectTipo.appendChild(opt);
        });

        // Poblar select de áreas
        const selectArea = document.getElementById("filtroAreaHistorial");
        selectArea.innerHTML = '<option value="">Todas</option>';
        (areasData.areas || []).forEach((a) => {
          const opt = document.createElement("option");
          opt.value = a.id;
          opt.textContent = a.nombre;
          selectArea.appendChild(opt);
        });

        this.cargarHistorialReportes();
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar el historial de reportes");
      });
  },

  cargarHistorialReportes() {
    const ano = document.getElementById("filtroAno").value;
    const mes = document.getElementById("filtroMes").value;
    const estado = document.getElementById("filtroEstado")?.value || "";
    const tipoId = document.getElementById("filtroTipoHistorial")?.value || "";
    const areaId = document.getElementById("filtroAreaHistorial")?.value || "";
    const container = document.getElementById("historialContainer");
    container.innerHTML = "";

    if (!ano || !mes) {
      const p = document.createElement("p");
      p.style.cssText = "text-align: center; color: #999; padding: 30px;";
      p.textContent = "Selecciona un año y mes para ver los reportes";
      container.appendChild(p);
      return;
    }

    const reportesFiltrados = this.todasIncidencias.filter((inc) => {
      if (!inc.fecha_creacion) return false;
      const fecha = new Date(inc.fecha_creacion);
      if (fecha.getFullYear() !== parseInt(ano)) return false;
      if (fecha.getMonth() + 1 !== parseInt(mes)) return false;
      if (estado && inc.estado !== estado) return false;
      if (tipoId && String(inc.id_tipo) !== tipoId) return false;
      if (areaId && String(inc.id_area_responsable) !== areaId) return false;
      return true;
    });

    if (reportesFiltrados.length === 0) {
      const p = document.createElement("p");
      p.style.cssText = "text-align: center; color: #999; padding: 30px;";
      p.textContent = "No hay reportes para este período";
      container.appendChild(p);
      return;
    }

    const table = document.createElement("table");
    table.className = "table";

    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    [
      "ID",
      "Tipo",
      "Reportado por",
      "Ubicación",
      "Estado",
      "Fecha",
      "Fecha de Solución",
    ].forEach((header) => {
      const th = document.createElement("th");
      th.textContent = header;
      headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");

    reportesFiltrados.forEach((inc) => {
      const row = document.createElement("tr");

      [
        inc.id,
        inc.tipo_nombre || "N/A",
        inc.usuario_nombre || "N/A",
        inc.ubicacion_nombre || "N/A",
      ].forEach((valor) => {
        const td = document.createElement("td");
        td.textContent = valor;
        row.appendChild(td);
      });

      const estadoCell = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = "badge";
      if (inc.estado === "pendiente") {
        badge.className += " badge-pending";
        badge.textContent = "Pendiente";
      } else if (inc.estado === "en_revision") {
        badge.className += " badge-review";
        badge.textContent = "En Revisión";
      } else {
        badge.className += " badge-resolved";
        badge.textContent = "Resuelto";
      }
      estadoCell.appendChild(badge);
      row.appendChild(estadoCell);

      const fechaCell = document.createElement("td");
      fechaCell.textContent = new Date(inc.fecha_creacion).toLocaleDateString();
      row.appendChild(fechaCell);

      const solucionCell = document.createElement("td");
      solucionCell.textContent = inc.fecha_solucion
        ? new Date(inc.fecha_solucion).toLocaleDateString()
        : "No resuelta";
      row.appendChild(solucionCell);

      tbody.appendChild(row);
    });

    table.appendChild(tbody);
    container.appendChild(table);
  },

  // ==================== FUNCIÓN COMÚN: AULAS Y LABORATORIOS ====================

  crearCardUbicacion(container, ubicacion, tipo) {
    const card = document.createElement("div");
    card.className = "card";
    card.style.marginBottom = "15px";

    const header = document.createElement("div");
    header.style.cssText =
      "display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;";

    const title = document.createElement("h3");
    title.style.cssText = "color: var(--azul-principal); margin: 0;";
    title.textContent = ubicacion.nombre;

    const location = document.createElement("span");
    location.style.cssText = "font-size: 12px; color: #999;";
    location.textContent = `Piso ${ubicacion.piso} • Capacidad: ${ubicacion.capacidad} estudiantes`;

    header.appendChild(title);
    header.appendChild(location);
    card.appendChild(header);

    const equiposDiv = document.createElement("div");
    equiposDiv.style.cssText =
      "background: var(--azul-claro); padding: 15px; border-radius: 8px; margin-bottom: 15px;";

    const pcsDiv = document.createElement("div");
    pcsDiv.style.cssText =
      "display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 13px;";
    const pcsSpan = document.createElement("span");
    pcsSpan.textContent = `💻 PCs: ${ubicacion.cantidad_pcs || 0}`;
    pcsDiv.appendChild(pcsSpan);
    equiposDiv.appendChild(pcsDiv);

    const lucesDiv = document.createElement("div");
    lucesDiv.style.cssText =
      "display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 13px;";
    const lucesSpan = document.createElement("span");
    lucesSpan.textContent = `💡 Luces: ${ubicacion.cantidad_luces || 0}`;
    lucesDiv.appendChild(lucesSpan);
    equiposDiv.appendChild(lucesDiv);

    const proyectorDiv = document.createElement("div");
    proyectorDiv.style.cssText =
      "display: flex; align-items: center; gap: 8px; font-size: 13px;";
    const proySpan = document.createElement("span");
    proySpan.textContent = `📽️ Proyectores: ${ubicacion.cantidad_proyectores || 0}`;
    proyectorDiv.appendChild(proySpan);
    equiposDiv.appendChild(proyectorDiv);

    card.appendChild(equiposDiv);

    const btnGroup = document.createElement("div");
    btnGroup.style.cssText = "display: flex; gap: 10px;";

    const btnEdit = document.createElement("button");
    btnEdit.className = "btn btn-primary btn-small";
    btnEdit.textContent = "✏️ Editar";
    btnEdit.onclick = () =>
      tipo === "aula"
        ? this.editAula(ubicacion)
        : this.editLaboratorio(ubicacion);

    const btnDelete = document.createElement("button");
    btnDelete.className = "btn btn-danger btn-small";
    btnDelete.textContent = "🗑️ Eliminar";
    btnDelete.onclick = () =>
      tipo === "aula"
        ? this.deleteAula(ubicacion.id)
        : this.deleteLaboratorio(ubicacion.id);

    btnGroup.appendChild(btnEdit);
    btnGroup.appendChild(btnDelete);
    card.appendChild(btnGroup);

    container.appendChild(card);
  },

  // ==================== EDITAR USUARIO ====================

  openEditarUsuarioModal(u) {
    this.usuarioEditandoId = u.id;
    document.getElementById("editarUsuarioTitulo").textContent =
      `Editar: ${u.nombre} ${u.apellido}`;
    document.getElementById("editNombre").value = u.nombre || "";
    document.getElementById("editApellido").value = u.apellido || "";
    document.getElementById("editEmail").value = u.email || "";
    document.getElementById("editCelular").value = u.numero_celular || "";
    document.getElementById("editCarrera").value = u.carrera || "";
    document.getElementById("editDireccion").value = u.direccion || "";
    document.getElementById("editCarreraLabel").textContent =
      u.rol === "docente" ? "Facultad" : "Carrera";
    document.getElementById("editarUsuarioModal").classList.add("show");
  },

  closeEditarUsuarioModal() {
    document.getElementById("editarUsuarioModal").classList.remove("show");
    this.usuarioEditandoId = null;
  },

  saveEditarUsuario() {
    if (!this.usuarioEditandoId) return;

    const payload = {
      nombre: document.getElementById("editNombre").value,
      apellido: document.getElementById("editApellido").value,
      email: document.getElementById("editEmail").value,
      numero_celular: document.getElementById("editCelular").value,
      carrera: document.getElementById("editCarrera").value,
      direccion: document.getElementById("editDireccion").value,
    };

    fetch(`/api/admin/usuarios/${this.usuarioEditandoId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.closeEditarUsuarioModal();
          this.showSuccess("Usuario actualizado correctamente");
          this.loadUsuariosPage();
        } else {
          this.showError(data.error || "Error al actualizar usuario");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
      });
  },

  // ==================== ESTADÍSTICAS ====================

  loadEstadisticas() {
    fetch("/api/estadisticas", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        // Tarjetas de estado
        const estadoMap = {};
        (data.por_estado || []).forEach((e) => (estadoMap[e.estado] = e.total));
        document.getElementById("statIncPendientes").textContent =
          estadoMap["pendiente"] || 0;
        document.getElementById("statIncRevision").textContent =
          estadoMap["en_revision"] || 0;
        document.getElementById("statIncResueltas").textContent =
          estadoMap["resuelto"] || 0;
        document.getElementById("statUsuariosActivos").textContent =
          data.usuarios_activos || 0;

        // Barras por tipo
        this.renderBarras(
          "statPorTipoContainer",
          data.por_tipo || [],
          "nombre",
        );

        // Barras por área
        this.renderBarras(
          "statPorAreaContainer",
          data.por_area || [],
          "nombre",
        );
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar estadísticas");
      });
  },

  renderBarras(containerId, items, labelKey) {
    const container = document.getElementById(containerId);
    container.innerHTML = "";

    if (!items.length) {
      container.innerHTML =
        '<p style="text-align: center; color: #999; padding: 20px;">Sin datos acumulados</p>';
      return;
    }

    const maxVal = Math.max(...items.map((i) => i.total));

    items.forEach((item) => {
      const fila = document.createElement("div");
      fila.style.cssText =
        "display: flex; align-items: center; gap: 12px; margin-bottom: 12px;";

      const label = document.createElement("div");
      label.style.cssText =
        "min-width: 160px; font-size: 13px; color: #333; text-align: right;";
      label.textContent = item[labelKey];

      const barWrap = document.createElement("div");
      barWrap.style.cssText =
        "flex: 1; background: var(--azul-claro); border-radius: 6px; overflow: hidden;";

      const bar = document.createElement("div");
      const pct = maxVal > 0 ? Math.round((item.total / maxVal) * 100) : 0;
      bar.style.cssText = `width: ${pct}%; min-width: 4px; background: var(--azul-principal); height: 28px; border-radius: 6px; transition: width 0.4s ease;`;

      const num = document.createElement("div");
      num.style.cssText =
        "min-width: 30px; font-size: 13px; font-weight: bold; color: var(--azul-principal);";
      num.textContent = item.total;

      barWrap.appendChild(bar);
      fila.appendChild(label);
      fila.appendChild(barWrap);
      fila.appendChild(num);
      container.appendChild(fila);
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

document.addEventListener("DOMContentLoaded", () => {
  AdminUI.init();
});
