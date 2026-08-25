const MantenimientoUI = {
  currentPage: "dashboard",
  user: null,
  incidencias: [],
  estadoPendiente: { id: null, nuevoEstado: null },

  rolLabels: {
    estudiante: "Estudiante",
    docente: "Docente",
  },

  estadoLabels: {
    pendiente: "Pendiente",
    en_revision: "En Revisión",
    resuelto: "Resuelto",
  },

  estadoBadgeClass: {
    pendiente: "badge-pending",
    en_revision: "badge-review",
    resuelto: "badge-resolved",
  },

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

    // Listener del formulario de confirmación de cambio de estado
    document
      .getElementById("confirmarEstadoForm")
      .addEventListener("submit", (e) => {
        e.preventDefault();
        this.confirmarCambioEstado();
      });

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
    else if (page === "pendientes") this.loadPendientes();
    else if (page === "revision") this.loadRevision();
    else if (page === "resueltos") this.loadResueltos();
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
          this.incidencias = data.incidencias;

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

  // ==================== PENDIENTES ====================

  loadPendientes() {
    fetch("/api/incidencias", {
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.incidencias) {
          const pendientes = data.incidencias.filter(
            (i) => i.estado === "pendiente",
          );
          this.mostrarTabla(pendientes, "pendientes-page");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar reportes pendientes");
      });
  },

  // ==================== EN REVISIÓN ====================

  loadRevision() {
    fetch("/api/incidencias", {
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.incidencias) {
          const revision = data.incidencias.filter(
            (i) => i.estado === "en_revision",
          );
          this.mostrarTabla(revision, "revision-page");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar reportes en revisión");
      });
  },

  // ==================== RESUELTOS ====================

  loadResueltos() {
    fetch("/api/incidencias", {
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.incidencias) {
          const resueltos = data.incidencias.filter(
            (i) => i.estado === "resuelto",
          );
          this.mostrarTabla(resueltos, "resueltos-page");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar reportes resueltos");
      });
  },

  // ==================== MOSTRAR TABLA ====================

  mostrarTabla(reportes, pageId) {
    const page = document.getElementById(pageId);
    const table = page.querySelector(".table");
    const sinReportes = page.querySelector("#sinReportes");
    const tbody = page.querySelector("tbody");

    if (reportes.length > 0) {
      // Mostrar tabla
      if (table) table.style.display = "table";
      if (sinReportes) sinReportes.style.display = "none";

      tbody.innerHTML = "";

      reportes.forEach((reporte) => {
        const row = document.createElement("tr");

        const idCell = document.createElement("td");
        idCell.textContent = reporte.id;
        row.appendChild(idCell);

        const tipoCell = document.createElement("td");
        tipoCell.textContent = reporte.tipo_nombre || "N/A";
        row.appendChild(tipoCell);

        const reportadoCell = document.createElement("td");
        const nombreReportante = reporte.usuario_nombre || "N/A";
        const rolReportante = this.rolLabels[reporte.usuario_rol] || "";
        reportadoCell.textContent = rolReportante
          ? `${nombreReportante} (${rolReportante})`
          : nombreReportante;
        row.appendChild(reportadoCell);

        const fechaCell = document.createElement("td");
        const fecha = new Date(reporte.fecha_creacion);
        fechaCell.textContent = fecha.toLocaleDateString();
        row.appendChild(fechaCell);

        const accionCell = document.createElement("td");
        const btnVer = document.createElement("button");
        btnVer.className = "btn btn-primary btn-small";
        btnVer.textContent = "👁️ Ver";
        btnVer.onclick = () => this.verDetalles(reporte.id);

        let btnAccion = null;
        if (reporte.estado === "pendiente") {
          btnAccion = document.createElement("button");
          btnAccion.className = "btn btn-secondary btn-small";
          btnAccion.textContent = "⏳ En Revisión";
          btnAccion.onclick = () =>
            this.abrirConfirmarEstado(reporte.id, "en_revision");
        } else if (reporte.estado === "en_revision") {
          btnAccion = document.createElement("button");
          btnAccion.className = "btn btn-success btn-small";
          btnAccion.textContent = "✅ Resuelto";
          btnAccion.onclick = () =>
            this.abrirConfirmarEstado(reporte.id, "resuelto");
        }

        accionCell.appendChild(btnVer);
        if (btnAccion) {
          accionCell.appendChild(document.createTextNode(" "));
          accionCell.appendChild(btnAccion);
        }

        row.appendChild(accionCell);
        tbody.appendChild(row);
      });
    } else {
      // Mostrar mensaje sin reportes
      if (table) table.style.display = "none";
      if (sinReportes) sinReportes.style.display = "block";
    }
  },

  // ==================== DETALLES ====================

  verDetalles(id) {
    fetch(`/api/incidencias/${id}`, {
      credentials: "include",
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (ok && data.incidencia) {
          this.renderDetalleModal(data.incidencia);
          document.getElementById("detalleModal").classList.add("show");
        } else {
          this.showError(data.error || "Error al cargar detalles");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error al cargar detalles");
      });
  },

  closeDetalleModal() {
    document.getElementById("detalleModal").classList.remove("show");
  },

  renderDetalleModal(inc) {
    document.getElementById("detalleModalTitle").textContent =
      `Reporte #${inc.id} — ${inc.tipo_nombre || "N/A"}`;

    const body = document.getElementById("detalleModalBody");
    body.innerHTML = "";

    const crearCampo = (icono, label, valorTexto) => {
      const campo = document.createElement("div");

      const etiqueta = document.createElement("div");
      etiqueta.style.cssText =
        "font-size: 11px; color: #999; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px;";
      etiqueta.textContent = `${icono} ${label}`;

      const valor = document.createElement("div");
      valor.style.cssText = "font-size: 14px; color: #333; font-weight: 500;";
      valor.textContent = valorTexto;

      campo.appendChild(etiqueta);
      campo.appendChild(valor);
      return campo;
    };

    const crearGrilla = (...campos) => {
      const grilla = document.createElement("div");
      grilla.style.cssText =
        "display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px;";
      campos.forEach((c) => grilla.appendChild(c));
      return grilla;
    };

    // Estado, bien visible arriba
    const filaEstado = document.createElement("div");
    filaEstado.style.cssText =
      "display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 16px; border-bottom: 1px solid #eee;";
    const badge = document.createElement("span");
    badge.className = `badge ${this.estadoBadgeClass[inc.estado] || ""}`;
    badge.style.fontSize = "13px";
    badge.textContent = this.estadoLabels[inc.estado] || inc.estado;
    const idSpan = document.createElement("span");
    idSpan.style.cssText = "font-size: 12px; color: #999;";
    idSpan.textContent = `ID #${inc.id}`;
    filaEstado.appendChild(badge);
    filaEstado.appendChild(idSpan);
    body.appendChild(filaEstado);

    // Reportado por / Ubicación
    const rolReportante = this.rolLabels[inc.usuario_rol] || "";
    body.appendChild(
      crearGrilla(
        crearCampo(
          "👤",
          "Reportado por",
          rolReportante
            ? `${inc.usuario_nombre} (${rolReportante})`
            : inc.usuario_nombre || "N/A",
        ),
        crearCampo(
          "📍",
          "Ubicación",
          inc.ubicacion_nombre || "Sin especificar",
        ),
      ),
    );

    // Descripción destacada
    const filaDesc = document.createElement("div");
    filaDesc.style.cssText = "margin-bottom: 16px;";
    const etiquetaDesc = document.createElement("div");
    etiquetaDesc.style.cssText =
      "font-size: 11px; color: #999; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px;";
    etiquetaDesc.textContent = "📝 Descripción";
    const valorDesc = document.createElement("p");
    valorDesc.style.cssText =
      "font-size: 14px; color: #333; background: var(--azul-claro); padding: 12px 14px; border-radius: 8px; margin: 0; line-height: 1.5;";
    valorDesc.textContent = inc.descripcion;
    filaDesc.appendChild(etiquetaDesc);
    filaDesc.appendChild(valorDesc);
    body.appendChild(filaDesc);

    // Fecha reporte / Fecha solución
    body.appendChild(
      crearGrilla(
        crearCampo(
          "📅",
          "Fecha de Reporte",
          new Date(inc.fecha_creacion).toLocaleDateString(),
        ),
        crearCampo(
          "✅",
          "Fecha de Solución",
          inc.fecha_solucion
            ? new Date(inc.fecha_solucion).toLocaleDateString()
            : "No resuelta",
        ),
      ),
    );

    // Notas del técnico
    const filaNotas = document.createElement("div");
    filaNotas.style.cssText = "margin-bottom: 4px;";
    const etiquetaNotas = document.createElement("div");
    etiquetaNotas.style.cssText =
      "font-size: 11px; color: #999; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px;";
    etiquetaNotas.textContent = "🔧 Notas del Técnico";
    const valorNotas = document.createElement("p");
    valorNotas.style.cssText = inc.notas_tecnico
      ? "font-size: 14px; color: #333; background: var(--gris-claro); padding: 12px 14px; border-radius: 8px; margin: 0; line-height: 1.5;"
      : "font-size: 13px; color: #aaa; font-style: italic; margin: 0;";
    valorNotas.textContent =
      inc.notas_tecnico || "Todavía no hay notas registradas";
    filaNotas.appendChild(etiquetaNotas);
    filaNotas.appendChild(valorNotas);
    body.appendChild(filaNotas);

    // Acciones rápidas según el estado actual
    const acciones = document.getElementById("detalleModalAcciones");
    acciones.innerHTML = "";

    if (inc.estado === "pendiente") {
      const btn = document.createElement("button");
      btn.className = "btn btn-secondary";
      btn.style.flex = "1";
      btn.textContent = "⏳ Marcar En Revisión";
      btn.onclick = () => {
        this.closeDetalleModal();
        this.abrirConfirmarEstado(inc.id, "en_revision");
      };
      acciones.appendChild(btn);
    } else if (inc.estado === "en_revision") {
      const btn = document.createElement("button");
      btn.className = "btn btn-success";
      btn.style.flex = "1";
      btn.textContent = "✅ Marcar Resuelto";
      btn.onclick = () => {
        this.closeDetalleModal();
        this.abrirConfirmarEstado(inc.id, "resuelto");
      };
      acciones.appendChild(btn);
    }
  },

  // ==================== CAMBIAR ESTADO ====================

  abrirConfirmarEstado(id, nuevoEstado) {
    this.estadoPendiente = { id, nuevoEstado };

    const titulos = {
      en_revision: "Marcar como En Revisión",
      resuelto: "Marcar como Resuelto",
    };
    document.getElementById("confirmarEstadoTitulo").textContent =
      titulos[nuevoEstado] || "Actualizar Estado";
    document.getElementById("notasTecnicoInput").value = "";
    document.getElementById("confirmarEstadoModal").classList.add("show");
  },

  closeConfirmarEstadoModal() {
    document.getElementById("confirmarEstadoModal").classList.remove("show");
  },

  confirmarCambioEstado() {
    const notas = document.getElementById("notasTecnicoInput").value;
    const { id, nuevoEstado } = this.estadoPendiente;

    this.closeConfirmarEstadoModal();
    this.aplicarCambioEstado(id, nuevoEstado, notas);
  },

  aplicarCambioEstado(id, nuevoEstado, notas) {
    fetch(`/api/incidencias/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        estado: nuevoEstado,
        notas_tecnico: notas,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          this.showSuccess("Incidencia actualizada correctamente");

          // Recargar según página actual
          if (this.currentPage === "pendientes") this.loadPendientes();
          else if (this.currentPage === "revision") this.loadRevision();
          else if (this.currentPage === "resueltos") this.loadResueltos();

          this.loadDashboard();
        } else {
          this.showError(data.error || "Error al actualizar");
        }
      })
      .catch((err) => {
        console.error("Error:", err);
        this.showError("Error de conexión");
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

document.addEventListener("DOMContentLoaded", () => MantenimientoUI.init());
