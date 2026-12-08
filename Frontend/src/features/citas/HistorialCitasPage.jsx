// ============================================================
// PANTALLA DE HISTORIAL DE CITAS / MIS CITAS
// ============================================================
// - Si entra un Cliente: consulta sus citas reales en GET /api/citas,
//   permite reprogramar (PUT /api/citas/:id) o cancelar (PATCH).
// - Si entra el personal (Admin / Recepcionista / Profesional):
//   muestra todas las citas reales compartidas en el servidor.

import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import BootstrapModal from '../../components/ui/BootstrapModal'
import { useAuth } from '../../context/auth-context'
import { api } from '../../lib/api'
import { ROLES } from '../../lib/roles'

// cristian: agregamos la opción 'Reprogramadas' para que coincida con la tarjeta del Dashboard
const FILTROS_ESTADO = [
  { etiqueta: 'Todas', valor: 'Todas' },
  { etiqueta: 'Pendientes', valor: 'pendiente' },
  { etiqueta: 'Confirmadas', valor: 'confirmada' },
  { etiqueta: 'Completadas', valor: 'completada' },
  { etiqueta: 'Canceladas', valor: 'cancelada' },
  { etiqueta: 'Reprogramadas', valor: 'reprogramada' },
]

function etiquetaEstado(estado) {
  if (!estado) return 'Pendiente'
  const limpio = String(estado).toLowerCase()
  return limpio.charAt(0).toUpperCase() + limpio.slice(1)
}

function claseBadgeEstado(estado) {
  switch (String(estado || '').toLowerCase()) {
    case 'completada':
      return 'bg-success-subtle text-success'
    case 'pendiente':
      return 'bg-primary-subtle text-primary'
    case 'confirmada':
      return 'bg-info-subtle text-info'
    case 'cancelada':
      return 'bg-danger-subtle text-danger'
    case 'reprogramada':
      return 'bg-warning-subtle text-warning-emphasis'
    default:
      return 'bg-secondary-subtle text-secondary'
  }
}

function mapearCitaServidor(c) {
  const mascotaNombre = c.mascota?.nombre || 'Mascota'
  const mascotaEspecie = c.mascota?.especie ? ` · ${c.mascota.especie}` : ''

  return {
    id: c.id,
    cliente: c.cliente?.nombre || 'Cliente',
    mascota: mascotaNombre,
    mascotaDetalle: `${mascotaNombre}${mascotaEspecie}`,
    personal: c.profesional?.nombre || 'Profesional asignado',
    servicio: c.servicio?.nombre || 'Servicio',
    fecha: c.fecha,
    hora: c.hora ? String(c.hora).slice(0, 5) : '09:00',
    estado: String(c.estado || 'pendiente').toLowerCase(),
    notas: c.notas || '',
  }
}

function MisCitasCliente() {
  const navigate = useNavigate()
  const [citas, setCitas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [citaReprogramar, setCitaReprogramar] = useState(null)
  const [nuevaFecha, setNuevaFecha] = useState('')
  const [nuevaHora, setNuevaHora] = useState('09:00')
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    let activo = true

    async function cargarMisCitas() {
      try {
        const respuesta = await api.get('/citas')
        if (activo) {
          const lista = (respuesta.datos?.citas || []).map(mapearCitaServidor)
          setCitas(lista)
        }
      } catch (error) {
        if (activo) {
          toast.error(error.message || 'No se pudieron cargar tus citas')
        }
      } finally {
        if (activo) {
          setCargando(false)
        }
      }
    }

    cargarMisCitas()

    return () => {
      activo = false
    }
  }, [])

  // cristian: incluimos 'reprogramada' dentro de las próximas citas activas del cliente
  const proximas = citas.filter(
    (c) =>
      c.estado === 'pendiente' ||
      c.estado === 'confirmada' ||
      c.estado === 'reprogramada',
  )
  const historial = citas.filter(
    (c) => c.estado === 'completada' || c.estado === 'cancelada',
  )

  function abrirReprogramar(cita) {
    setCitaReprogramar(cita)
    setNuevaFecha(cita.fecha)
    setNuevaHora(cita.hora)
  }

  async function confirmarReprogramacion() {
    if (!citaReprogramar) return
    setGuardando(true)
    try {
      const respuesta = await api.put(`/citas/${citaReprogramar.id}`, {
        fecha: nuevaFecha,
        hora: nuevaHora,
      })
      const actualizada = respuesta.datos?.cita
        ? {
            ...mapearCitaServidor(respuesta.datos.cita),
            estado: 'reprogramada',
          }
        : {
            ...citaReprogramar,
            fecha: nuevaFecha,
            hora: nuevaHora,
            estado: 'reprogramada',
          }

      setCitas((prev) =>
        prev.map((c) => (c.id === citaReprogramar.id ? actualizada : c)),
      )
      setCitaReprogramar(null)
      toast.success('Cita reprogramada correctamente')
    } catch (error) {
      toast.error(error.message || 'No se pudo reprogramar la cita')
    } finally {
      setGuardando(false)
    }
  }

  async function cancelarCita(id) {
    try {
      await api.patch(`/citas/${id}/estado`, { estado: 'cancelada' })
      setCitas((prev) =>
        prev.map((c) => (c.id === id ? { ...c, estado: 'cancelada' } : c)),
      )
      toast.success('Cita cancelada')
    } catch (error) {
      toast.error(error.message || 'No se pudo cancelar la cita')
    }
  }

  if (cargando) {
    return (
      <div className="card border-0 shadow-sm p-4 rounded-4 text-center text-muted">
        Cargando tus citas...
      </div>
    )
  }

  return (
    <div>
      <div className="d-flex justify-content-end mb-3">
        <button
          type="button"
          onClick={() => navigate('/citas/nueva')}
          className="btn btn-primary btn-sm rounded-pill px-3 fw-medium"
        >
          <i className="bi bi-plus-lg me-1" /> Nueva Cita
        </button>
      </div>

      {/* PRÓXIMAS CITAS */}
      <h6 className="text-muted text-uppercase fw-bold mb-3 sicvet-inline-style-008">
        PRÓXIMAS CITAS
      </h6>

      {proximas.length === 0 ? (
        <div className="card border-0 shadow-sm p-4 rounded-4 mb-4 text-muted small">
          No tienes citas próximas programadas.
        </div>
      ) : (
        proximas.map((cita, idx) => (
          <div
            key={cita.id}
            className={`card border-0 shadow-sm p-4 rounded-4 ${
              idx === proximas.length - 1 ? 'mb-4' : 'mb-3'
            }`}
          >
            <div className="d-flex justify-content-between align-items-start">
              <div>
                <h6 className="fw-bold mb-0">{cita.mascota}</h6>
                <p className="text-muted small mb-3">{cita.servicio}</p>
                <div className="d-flex gap-4 text-muted small mb-2">
                  <span>
                    <i className="bi bi-calendar me-1" /> {cita.fecha}
                  </span>
                  <span>
                    <i className="bi bi-clock me-1" /> {cita.hora}
                  </span>
                </div>
                <p className="text-muted small mb-0">
                  <i className="bi bi-person me-1" /> {cita.personal}
                </p>
                {cita.notas && (
                  <p className="text-muted small mt-2 mb-0">
                    <i className="bi bi-chat-left-text me-1" />{' '}
                    <strong>Notas:</strong> {cita.notas}
                  </p>
                )}
              </div>
              <span
                className={`badge ${claseBadgeEstado(cita.estado)} rounded-pill px-3 py-2`}
              >
                {etiquetaEstado(cita.estado)}
              </span>
            </div>
            <div className="d-flex align-items-center gap-3 mt-4">
              <button
                type="button"
                className="btn btn-outline-primary btn-sm rounded-pill px-4 py-2 fw-medium"
                onClick={() => abrirReprogramar(cita)}
              >
                Reprogramar
              </button>
              <button
                type="button"
                className="btn btn-link text-danger text-decoration-none btn-sm fw-medium"
                onClick={() => cancelarCita(cita.id)}
              >
                Cancelar
              </button>
            </div>
          </div>
        ))
      )}

      {/* HISTORIAL */}
      <h6 className="text-muted text-uppercase fw-bold mb-3 sicvet-inline-style-008">
        HISTORIAL
      </h6>

      {historial.length === 0 ? (
        <div className="card border-0 shadow-sm p-4 rounded-4 text-muted small">
          Aún no tienes citas en tu historial.
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {historial.map((cita) => (
            <div key={cita.id} className="card border-0 shadow-sm p-4 rounded-4">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <h6 className="fw-bold mb-0">{cita.mascota}</h6>
                  <p className="text-muted small mb-3">{cita.servicio}</p>
                  <div className="d-flex gap-4 text-muted small mb-2">
                    <span>
                      <i className="bi bi-calendar me-1" /> {cita.fecha}
                    </span>
                    <span>
                      <i className="bi bi-clock me-1" /> {cita.hora}
                    </span>
                  </div>
                  <p className="text-muted small mb-0">
                    <i className="bi bi-person me-1" /> {cita.personal}
                  </p>
                  {cita.notas && (
                    <p className="text-muted small mt-2 mb-0">
                      <i className="bi bi-chat-left-text me-1" />{' '}
                      <strong>Notas:</strong> {cita.notas}
                    </p>
                  )}
                </div>
                <span
                  className={`badge ${claseBadgeEstado(cita.estado)} rounded-pill px-3 py-2`}
                >
                  {etiquetaEstado(cita.estado)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL REPROGRAMAR */}
      <BootstrapModal
        abierto={Boolean(citaReprogramar)}
        onCerrar={() => setCitaReprogramar(null)}
      >
        <div className="modal-header border-0 pb-0">
          <h5 className="modal-title fw-bold">Reprogramar Cita</h5>
          <button
            type="button"
            className="btn-close"
            onClick={() => setCitaReprogramar(null)}
            aria-label="Cerrar"
          />
        </div>
        <div className="modal-body py-3">
          <div className="row g-2">
            <div className="col-6">
              <label className="form-label text-uppercase text-secondary fw-bold sicvet-inline-style-008">
                NUEVA FECHA
              </label>
              <input
                type="date"
                className="form-control border rounded-3 shadow-none"
                value={nuevaFecha}
                onChange={(e) => setNuevaFecha(e.target.value)}
              />
            </div>
            <div className="col-6">
              <label className="form-label text-uppercase text-secondary fw-bold sicvet-inline-style-008">
                NUEVA HORA
              </label>
              <select
                className="form-select border rounded-3 shadow-none"
                value={nuevaHora}
                onChange={(e) => setNuevaHora(e.target.value)}
              >
                <option value="08:00">08:00 AM</option>
                <option value="09:00">09:00 AM</option>
                <option value="10:30">10:30 AM</option>
                <option value="11:00">11:00 AM</option>
                <option value="14:00">02:00 PM</option>
                <option value="15:30">03:30 PM</option>
              </select>
            </div>
          </div>
        </div>
        <div className="modal-footer border-0 pt-0 d-flex gap-2">
          <button
            type="button"
            className="btn btn-light rounded-pill px-4 border flex-grow-1 text-secondary"
            onClick={() => setCitaReprogramar(null)}
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={guardando}
            className="btn btn-primary rounded-pill px-4 flex-grow-1 fw-medium"
            onClick={confirmarReprogramacion}
          >
            {guardando ? 'Guardando...' : 'Confirmar'}
          </button>
        </div>
      </BootstrapModal>
    </div>
  )
}

function HistorialPersonal({ rol }) {
  const navigate = useNavigate()
  // cristian: leemos y actualizamos ?estado= directamente desde la URL sin useEffect
  const [searchParams, setSearchParams] = useSearchParams()
  const estadoFiltro = searchParams.get('estado') || 'Todas'

  const [citas, setCitas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [fecha, setFecha] = useState('')

  const puedeCrear = [ROLES.ADMINISTRADOR, ROLES.RECEPCIONISTA].includes(rol)

  useEffect(() => {
    let activo = true

    async function cargarCitas() {
      try {
        const respuesta = await api.get('/citas')
        if (activo) {
          const lista = (respuesta.datos?.citas || []).map(mapearCitaServidor)
          setCitas(lista)
        }
      } catch (error) {
        if (activo) {
          toast.error(error.message || 'No se pudo cargar el historial de citas')
        }
      } finally {
        if (activo) {
          setCargando(false)
        }
      }
    }

    cargarCitas()

    return () => {
      activo = false
    }
  }, [])

  // cristian: actualiza el parámetro ?estado= en la URL al tocar cada pestaña
  function cambiarFiltroEstado(nuevoEstado) {
    if (nuevoEstado === 'Todas') {
      setSearchParams({})
    } else {
      setSearchParams({ estado: nuevoEstado })
    }
  }

  const filtradas = citas.filter((c) => {
    if (
      estadoFiltro !== 'Todas' &&
      c.estado !== String(estadoFiltro).toLowerCase()
    ) {
      return false
    }
    if (fecha && c.fecha !== fecha) return false
    const q = busqueda.trim().toLowerCase()
    if (!q) return true
    return (
      c.cliente.toLowerCase().includes(q) ||
      c.mascotaDetalle.toLowerCase().includes(q) ||
      c.personal.toLowerCase().includes(q) ||
      c.servicio.toLowerCase().includes(q) ||
      c.notas.toLowerCase().includes(q)
    )
  })

  return (
    <div>
      {/* Buscador, Fecha y Filtros de Estado */}
      <div className="d-flex flex-column gap-3 mb-4">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-center gap-3">
          <div className="input-group bg-white rounded-3 shadow-sm border-0 px-2 py-1 flex-grow-1 w-100">
            <span className="input-group-text bg-transparent border-0 text-muted">
              <i className="bi bi-search" />
            </span>
            <input
              type="text"
              className="form-control border-0 shadow-none bg-transparent"
              placeholder="Buscar por cliente, mascota, servicio o notas..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>

          <div className="d-flex align-items-center gap-2 w-100 w-md-auto">
            <div className="bg-white rounded-3 shadow-sm px-3 py-2 border-0 text-center flex-grow-1">
              <input
                type="date"
                className="border-0 bg-transparent text-muted small fw-medium shadow-none"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>

            {puedeCrear && (
              <button
                type="button"
                onClick={() => navigate('/citas/nueva')}
                className="btn btn-primary rounded-pill px-3 py-2 fw-medium text-nowrap"
              >
                <i className="bi bi-plus-lg me-1" /> Nueva Cita
              </button>
            )}
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          {FILTROS_ESTADO.map((f) => (
            <button
              key={f.valor}
              type="button"
              onClick={() => cambiarFiltroEstado(f.valor)}
              className={`btn rounded-pill px-3 py-1 border-0 small ${
                estadoFiltro === f.valor
                  ? 'btn-primary shadow-sm fw-semibold'
                  : 'btn-white bg-white text-secondary fw-medium'
              }`}
            >
              {f.etiqueta}
            </button>
          ))}
        </div>
      </div>

      {/* Contenedor Tabla */}
      <div className="card border-0 shadow-sm rounded-4 p-3">
        {cargando ? (
          <div className="text-center text-muted py-4">
            Cargando historial de citas...
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-borderless align-middle mb-0">
              <thead>
                <tr className="text-muted text-uppercase sicvet-inline-style-008">
                  <th>CLIENTE / MASCOTA</th>
                  <th>PERSONAL</th>
                  <th>SERVICIO / NOTAS</th>
                  <th>FECHA / HORA</th>
                  <th className="text-end pe-3">ESTADO</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-muted py-4">
                      No hay citas registradas con los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  filtradas.map((cita) => (
                    <tr key={cita.id}>
                      <td>
                        <strong>{cita.cliente}</strong>
                        <br />
                        <small className="text-muted">
                          {cita.mascotaDetalle}
                        </small>
                      </td>
                      <td>{cita.personal}</td>
                      <td>
                        <span>{cita.servicio}</span>
                        {cita.notas && (
                          <small className="text-muted d-block">
                            <i className="bi bi-chat-left-text me-1" />
                            {cita.notas}
                          </small>
                        )}
                      </td>
                      <td>
                        {cita.fecha}{' '}
                        <small className="text-muted">{cita.hora}</small>
                      </td>
                      <td className="text-end pe-3">
                        <span
                          className={`badge ${claseBadgeEstado(cita.estado)} rounded-pill px-3 py-2`}
                        >
                          {etiquetaEstado(cita.estado)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default function HistorialCitasPage() {
  const { usuario } = useAuth()

  if (usuario?.rol === ROLES.CLIENTE) {
    return <MisCitasCliente />
  }

  return <HistorialPersonal rol={usuario?.rol} />
}