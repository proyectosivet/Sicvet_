// ============================================================
// PANTALLA DE USUARIOS Y ROLES (SOLO ADMINISTRADOR)
// ============================================================
// Lista los usuarios reales desde el backend, permite filtrar,
// cambiar el rol del personal y activar o desactivar cuentas.

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
// cristian: importamos sesión actual, cliente HTTP, iniciales y constantes de roles
import { useAuth } from '../../context/auth-context'
import { api } from '../../lib/api'
import { iniciales } from '../../lib/formatters'
import { etiquetaRol, ROLES, ROLES_PERSONAL } from '../../lib/roles'

// Escoge el color del cuadrito de rol según el puesto de la persona.
function claseBadgeRol(rol) {
  switch (rol) {
    case ROLES.VETERINARIO:
      return 'bg-success-subtle text-success'
    case ROLES.ADMINISTRADOR:
      return 'bg-primary-subtle text-primary'
    case ROLES.RECEPCIONISTA:
      return 'bg-info-subtle text-info'
    case ROLES.PELUQUERO:
      return 'bg-warning-subtle text-warning-emphasis'
    default:
      return 'bg-secondary-subtle text-secondary'
  }
}

// cristian: color de avatar consistente según el rol del usuario
function colorAvatarPorRol(rol) {
  switch (rol) {
    case ROLES.ADMINISTRADOR:
    case ROLES.VETERINARIO:
      return 'bg-primary'
    case ROLES.RECEPCIONISTA:
      return 'bg-info'
    case ROLES.PELUQUERO:
      return 'bg-warning text-dark'
    default:
      return 'bg-secondary'
  }
}

export default function UsuariosPage() {
  // cristian: obtenemos el usuario autenticado para evitar desactivar la propia cuenta
  const { usuario: usuarioActual } = useAuth()

  const [usuarios, setUsuarios] = useState([])
  const [cargando, setCargando] = useState(true)
  const [procesandoId, setProcesandoId] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('todos')

  // cristian: cargamos los usuarios reales desde GET /api/usuarios al abrir la vista
  useEffect(() => {
    let activo = true

    async function cargarUsuarios() {
      try {
        const respuesta = await api.get('/usuarios')
        if (activo) {
          setUsuarios(respuesta.datos?.usuarios || [])
        }
      } catch (error) {
        if (activo) {
          toast.error(error.message || 'No se pudieron cargar los usuarios')
        }
      } finally {
        if (activo) {
          setCargando(false)
        }
      }
    }

    cargarUsuarios()

    return () => {
      activo = false
    }
  }, [])

  // cristian: actualiza el rol en el backend mediante PUT /api/usuarios/:id
  async function cambiarRol(id, nuevoRol) {
    setProcesandoId(id)
    try {
      const respuesta = await api.put(`/usuarios/${id}`, { rol: nuevoRol })
      const actualizado = respuesta.datos?.usuario

      setUsuarios((prev) =>
        prev.map((u) => (u.id === id ? { ...u, ...actualizado } : u)),
      )
      toast.success(`Rol actualizado a ${etiquetaRol(nuevoRol)}`)
    } catch (error) {
      toast.error(error.message || 'No se pudo actualizar el rol')
    } finally {
      setProcesandoId(null)
    }
  }

  // cristian: cambia entre 'activo' e 'inactivo' mediante PATCH /api/usuarios/:id/estado
  async function alternarEstado(usuarioObjetivo) {
    const nuevoEstado =
      usuarioObjetivo.estado === 'activo' ? 'inactivo' : 'activo'

    setProcesandoId(usuarioObjetivo.id)
    try {
      const respuesta = await api.patch(
        `/usuarios/${usuarioObjetivo.id}/estado`,
        { estado: nuevoEstado },
      )
      const actualizado = respuesta.datos?.usuario

      setUsuarios((prev) =>
        prev.map((u) =>
          u.id === usuarioObjetivo.id ? { ...u, ...actualizado } : u,
        ),
      )

      toast.success(
        nuevoEstado === 'activo'
          ? `Cuenta de ${usuarioObjetivo.nombre} activada`
          : `Cuenta de ${usuarioObjetivo.nombre} desactivada`,
      )
    } catch (error) {
      toast.error(error.message || 'No se pudo cambiar el estado del usuario')
    } finally {
      setProcesandoId(null)
    }
  }

  // cristian: filtrado en pantalla por nombre/correo y por estado activo/inactivo
  const usuariosFiltrados = usuarios.filter((u) => {
    const termino = busqueda.trim().toLowerCase()
    const coincideTexto =
      !termino ||
      u.nombre?.toLowerCase().includes(termino) ||
      u.correo?.toLowerCase().includes(termino)

    const coincideEstado =
      filtroEstado === 'todos' || u.estado === filtroEstado

    return coincideTexto && coincideEstado
  })

  return (
    <div>
      {/* cristian: barra de búsqueda y filtro por estado */}
      <div className="card border-0 shadow-sm rounded-4 p-3 mb-3">
        <div className="row g-2 align-items-center">
          <div className="col-12 col-md-6">
            <input
              type="text"
              className="form-control"
              placeholder="Buscar por nombre o correo..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <div className="col-12 col-md-6 d-flex justify-content-md-end gap-2">
            {[
              { id: 'todos', label: 'Todos' },
              { id: 'activo', label: 'Activos' },
              { id: 'inactivo', label: 'Inactivos' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFiltroEstado(tab.id)}
                className={`btn btn-sm rounded-pill px-3 ${
                  filtroEstado === tab.id ? 'btn-primary' : 'btn-light border'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tabla de Usuarios y Roles */}
      <div className="card border-0 shadow-sm rounded-4 p-3">
        {cargando ? (
          <div className="text-center text-muted py-4">
            Cargando usuarios...
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-borderless align-middle mb-0">
              <thead>
                <tr className="text-muted text-uppercase sicvet-inline-style-008">
                  <th>USUARIO</th>
                  <th>CORREO</th>
                  <th>ROL ACTUAL</th>
                  <th>ESTADO (ACTIVAR / DESACTIVAR)</th>
                  <th className="text-end pe-3">CAMBIAR ROL</th>
                </tr>
              </thead>
              <tbody>
                {usuariosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-muted py-4">
                      No se encontraron usuarios con ese filtro.
                    </td>
                  </tr>
                ) : (
                  usuariosFiltrados.map((usuario) => {
                    // cristian: validamos estado activo y si es la cuenta propia del admin
                    const estaActivo = usuario.estado === 'activo'
                    const esMismoUsuario =
                      Number(usuario.id) === Number(usuarioActual?.id)
                    const estaProcesando = procesandoId === usuario.id
                    const esCliente = usuario.rol === ROLES.CLIENTE

                    return (
                      <tr
                        key={usuario.id}
                        className={!estaActivo ? 'opacity-75' : ''}
                      >
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <div
                              className={`${colorAvatarPorRol(
                                usuario.rol,
                              )} text-white rounded-circle d-flex align-items-center justify-content-center fw-bold sicvet-inline-style-009`}
                            >
                              {iniciales(usuario.nombre || 'US')}
                            </div>
                            <div>
                              <strong>{usuario.nombre}</strong>
                              {esMismoUsuario && (
                                <span className="badge bg-light text-secondary border ms-2">
                                  Tú
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="text-secondary">{usuario.correo}</td>
                        <td>
                          <span
                            className={`badge ${claseBadgeRol(
                              usuario.rol,
                            )} rounded-pill px-3 py-2`}
                          >
                            {etiquetaRol(usuario.rol)}
                          </span>
                        </td>
                        <td>
                          {/* cristian: interruptor interactivo para cambiar estado activo/inactivo */}
                          <div className="form-check form-switch d-inline-flex align-items-center gap-2 m-0">
                            <input
                              className="form-check-input"
                              type="checkbox"
                              role="switch"
                              style={{
                                cursor: esMismoUsuario
                                  ? 'not-allowed'
                                  : 'pointer',
                              }}
                              checked={estaActivo}
                              disabled={estaProcesando || esMismoUsuario}
                              onChange={() => alternarEstado(usuario)}
                              title={
                                esMismoUsuario
                                  ? 'No puedes desactivar tu propia cuenta'
                                  : 'Clic para cambiar estado'
                              }
                              aria-label={`Cambiar estado de ${usuario.nombre}`}
                            />
                            <span
                              className={`small fw-medium ${
                                estaActivo ? 'text-success' : 'text-danger'
                              }`}
                            >
                              <i className="bi bi-circle-fill me-1 sicvet-inline-style-017" />
                              {estaActivo ? 'Activo' : 'Inactivo'}
                            </span>
                          </div>
                        </td>
                        <td className="text-end pe-3">
                          {esCliente ? (
                            <span className="text-muted small">
                              Cuenta de cliente
                            </span>
                          ) : (
                            <select
                              className="form-select form-select-sm border rounded-3 shadow-none d-inline-block w-auto"
                              value={usuario.rol}
                              disabled={estaProcesando || esMismoUsuario}
                              onChange={(e) =>
                                cambiarRol(usuario.id, e.target.value)
                              }
                              aria-label={`Cambiar rol de ${usuario.nombre}`}
                            >
                              {ROLES_PERSONAL.map((rol) => (
                                <option key={rol} value={rol}>
                                  {etiquetaRol(rol)}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}