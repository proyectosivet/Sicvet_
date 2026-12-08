// ============================================================
// PANTALLA PARA AGENDAR UNA NUEVA CITA
// ============================================================
// Carga clientes, mascotas y servicios reales desde el servidor,
// envía la reserva a POST /api/citas y redirige al historial.

import { useEffect, useState } from 'react'
// cristian: importamos useNavigate para ir al historial tras agendar
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import BootstrapModal from '../../components/ui/BootstrapModal'
import { useAuth } from '../../context/auth-context'
// cristian: importamos el cliente HTTP y la fecha de hoy para bloquear días pasados
import { api } from '../../lib/api'
import { fechaHoy } from '../../lib/formatters'
import { ROLES } from '../../lib/roles'

// cristian: IDs exactos de profesionales en Backend/src/data/usuarios.js
const PROFESIONALES_BASE = [
  { id: 3, nombre: 'Veterinario SICVET', especialidad: 'Veterinario' },
  { id: 4, nombre: 'Peluquero SICVET', especialidad: 'Peluquero' },
]

export default function NuevaCitaPage() {
  const { usuario } = useAuth()
  const navigate = useNavigate()
  const esCliente = usuario?.rol === ROLES.CLIENTE
  const esAdmin = usuario?.rol === ROLES.ADMINISTRADOR

  // cristian: listas reales cargadas desde el backend
  const [clientes, setClientes] = useState([])
  const [mascotas, setMascotas] = useState([])
  const [servicios, setServicios] = useState([])
  const [profesionales, setProfesionales] = useState(PROFESIONALES_BASE)
  const [cargandoDatos, setCargandoDatos] = useState(true)

  const [cliente, setCliente] = useState('')
  const [mascota, setMascota] = useState('')
  const [servicio, setServicio] = useState('')
  const [profesional, setProfesional] = useState('')
  const [fecha, setFecha] = useState('')
  const [hora, setHora] = useState('')
  const [notas, setNotas] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [modalConfirmacion, setModalConfirmacion] = useState(false)

  // cristian: cargamos clientes, mascotas y servicios reales al abrir la pantalla
  useEffect(() => {
    let activo = true

    async function cargarCatalogos() {
      try {
        const peticiones = [api.get('/mascotas'), api.get('/servicios')]

        if (!esCliente) {
          peticiones.push(api.get('/clientes'))
        }

        if (esAdmin) {
          peticiones.push(api.get('/usuarios'))
        }

        const resultados = await Promise.all(peticiones)

        if (!activo) return

        const listaMascotas = resultados[0].datos?.mascotas || []
        const listaServicios = (resultados[1].datos?.servicios || []).filter(
          (s) => s.activo !== false,
        )

        setMascotas(listaMascotas)
        setServicios(listaServicios)

        let indiceSiguiente = 2

        if (!esCliente) {
          const listaClientes = resultados[indiceSiguiente]?.datos?.clientes || []
          setClientes(listaClientes)
          indiceSiguiente += 1
        }

        if (esAdmin && resultados[indiceSiguiente]) {
          const listaUsuarios = resultados[indiceSiguiente].datos?.usuarios || []
          const profsActivos = listaUsuarios
            .filter(
              (u) =>
                [ROLES.VETERINARIO, ROLES.PELUQUERO].includes(u.rol) &&
                u.estado === 'activo',
            )
            .map((u) => ({
              id: u.id,
              nombre: u.nombre,
              especialidad:
                u.rol === ROLES.VETERINARIO ? 'Veterinario' : 'Peluquero',
            }))

          if (profsActivos.length > 0) {
            setProfesionales(profsActivos)
          }
        }
      } catch (error) {
        if (activo) {
          toast.error(
            error.message || 'No se pudieron cargar los datos para la cita',
          )
        }
      } finally {
        if (activo) {
          setCargandoDatos(false)
        }
      }
    }

    cargarCatalogos()

    return () => {
      activo = false
    }
  }, [esCliente, esAdmin])

  // cristian: si es personal de clínica, filtramos solo las mascotas del cliente elegido
  const mascotasDisponibles = esCliente
    ? mascotas
    : cliente
      ? mascotas.filter((m) => Number(m.clienteId) === Number(cliente))
      : []

  // cristian: enviamos la cita real al backend mediante POST /api/citas
  async function manejarEnvio(evento) {
    evento.preventDefault()
    setGuardando(true)

    try {
      const payload = {
        ...(esCliente ? {} : { clienteId: Number(cliente) }),
        mascotaId: Number(mascota),
        servicioId: Number(servicio),
        profesionalId: Number(profesional),
        fecha,
        hora,
        notas,
      }

      await api.post('/citas', payload)
      setModalConfirmacion(true)
    } catch (error) {
      toast.error(error.message || 'No se pudo agendar la cita')
    } finally {
      setGuardando(false)
    }
  }

  // cristian: al aceptar el modal redirigimos al historial para verificar la nueva cita
  function aceptarConfirmacion() {
    setModalConfirmacion(false)
    navigate('/citas')
  }

  return (
    <div className="d-flex justify-content-center">
      {/* Tarjeta del Formulario */}
      <div className="card border-0 shadow-sm rounded-4 overflow-hidden sicvet-inline-style-016">
        {/* Encabezado Azul de la Tarjeta */}
        <div className="bg-primary text-white p-4">
          <h5 className="fw-bold mb-1">Nueva Cita</h5>
          <p className="small mb-0 opacity-75">
            Complete los datos para agendar
          </p>
        </div>

        {/* Formulario */}
        <form className="p-4" onSubmit={manejarEnvio}>
          {!esCliente && (
            <div className="mb-3">
              <label className="form-label text-uppercase text-secondary fw-bold sicvet-inline-style-008">
                CLIENTE
              </label>
              <select
                className="form-select border rounded-3 shadow-none"
                value={cliente}
                disabled={cargandoDatos}
                onChange={(e) => {
                  setCliente(e.target.value)
                  // cristian: limpiamos la mascota elegida al cambiar de cliente
                  setMascota('')
                }}
                required
              >
                <option value="" disabled>
                  {cargandoDatos
                    ? 'Cargando clientes...'
                    : 'Seleccionar cliente...'}
                </option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} ({c.correo})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Selección de Mascota */}
          <div className="mb-3">
            <label className="form-label text-uppercase text-secondary fw-bold sicvet-inline-style-008">
              MASCOTA
            </label>
            <select
              className="form-select border rounded-3 shadow-none"
              value={mascota}
              disabled={cargandoDatos || (!esCliente && !cliente)}
              onChange={(e) => setMascota(e.target.value)}
              required
            >
              <option value="" disabled>
                {!esCliente && !cliente
                  ? 'Primero selecciona un cliente...'
                  : mascotasDisponibles.length === 0
                    ? 'No hay mascotas registradas para este cliente'
                    : 'Seleccionar mascota...'}
              </option>
              {mascotasDisponibles.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre} ({m.especie}
                  {m.raza ? ` - ${m.raza}` : ''})
                </option>
              ))}
            </select>
          </div>

          {/* Selección de Servicio */}
          <div className="mb-3">
            <label className="form-label text-uppercase text-secondary fw-bold sicvet-inline-style-008">
              SERVICIO
            </label>
            <select
              className="form-select border rounded-3 shadow-none"
              value={servicio}
              disabled={cargandoDatos}
              onChange={(e) => setServicio(e.target.value)}
              required
            >
              <option value="" disabled>
                Seleccionar servicio...
              </option>
              {servicios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </div>

          {/* Asignar Profesional */}
          <div className="mb-3">
            <label className="form-label text-uppercase text-secondary fw-bold sicvet-inline-style-008">
              VETERINARIO / PERSONAL
            </label>
            <select
              className="form-select border rounded-3 shadow-none"
              value={profesional}
              onChange={(e) => setProfesional(e.target.value)}
              required
            >
              <option value="" disabled>
                Seleccionar profesional...
              </option>
              {profesionales.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} ({p.especialidad})
                </option>
              ))}
            </select>
          </div>

          {/* Fecha y Hora */}
          <div className="row g-2 mb-3">
            <div className="col-6">
              <label className="form-label text-uppercase text-secondary fw-bold sicvet-inline-style-008">
                FECHA
              </label>
              <input
                type="date"
                className="form-control border rounded-3 shadow-none"
                min={fechaHoy()}
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                required
              />
            </div>
            <div className="col-6">
              <label className="form-label text-uppercase text-secondary fw-bold sicvet-inline-style-008">
                HORA
              </label>
              <select
                className="form-select border rounded-3 shadow-none"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                required
              >
                <option value="" disabled>
                  Seleccionar hora...
                </option>
                <option value="08:00">08:00 AM</option>
                <option value="09:00">09:00 AM</option>
                <option value="10:30">10:30 AM</option>
                <option value="11:00">11:00 AM</option>
                <option value="14:00">02:00 PM</option>
                <option value="15:30">03:30 PM</option>
              </select>
            </div>
          </div>

          {/* cristian: campo opcional de notas para el motivo de consulta */}
          <div className="mb-4">
            <label className="form-label text-uppercase text-secondary fw-bold sicvet-inline-style-008">
              MOTIVO / NOTAS (OPCIONAL)
            </label>
            <input
              type="text"
              className="form-control border rounded-3 shadow-none"
              placeholder="Ej. Control general o síntomas..."
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
            />
          </div>

          {/* Botón Submit */}
          <button
            type="submit"
            disabled={guardando || cargandoDatos}
            className="btn btn-primary w-100 rounded-pill py-2 fw-medium"
          >
            {guardando ? 'Agendando...' : 'Agendar Cita'}
          </button>
        </form>
      </div>

      {/* Confirmación de cita asignada */}
      <BootstrapModal
        abierto={modalConfirmacion}
        onCerrar={aceptarConfirmacion}
        dialogClassName="sicvet-inline-style-046"
        contentClassName="p-4 text-center"
      >
        <div className="modal-body p-0">
          <div className="bg-success-subtle text-success rounded-circle d-inline-flex align-items-center justify-content-center mb-3 sicvet-inline-style-048">
            <i className="bi bi-check-lg fs-2" />
          </div>
          <h5 className="fw-bold text-dark mb-2">¡Cita asignada!</h5>
          <p className="text-muted small mb-4">
            La cita se ha registrado correctamente y ya aparece en el historial.
          </p>
          <button
            type="button"
            className="btn btn-primary w-100 rounded-3 fw-semibold py-2"
            onClick={aceptarConfirmacion}
          >
            Ver en historial
          </button>
        </div>
      </BootstrapModal>
    </div>
  )
}