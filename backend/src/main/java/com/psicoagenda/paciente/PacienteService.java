package com.psicoagenda.paciente;

import com.psicoagenda.sesion.SesionResponse;
import com.psicoagenda.sesion.SesionService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.NotFoundException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class PacienteService {

    @Inject
    EntityManager em;

    @Inject
    SesionService sesionService;

    public List<PacienteResponse> listar(String q, EstadoPaciente estado, String estadoCuenta) {
        List<Paciente> pacientes = Paciente.list("ORDER BY codigo ASC");

        Map<Long, BigDecimal> facturadoPorPaciente = obtenerTotalesPorPaciente(
                "SELECT paciente_id, COALESCE(SUM(monto_facturado_usd), 0) FROM sesiones GROUP BY paciente_id"
        );
        Map<Long, BigDecimal> cobradoPorPaciente = obtenerTotalesPorPaciente(
                "SELECT paciente_id, COALESCE(SUM(monto_usd), 0) FROM pagos GROUP BY paciente_id"
        );

        String queryNorm = (q != null && !q.isBlank()) ? q.trim().toLowerCase() : null;
        String estadoCuentaNorm = (estadoCuenta != null && !estadoCuenta.isBlank())
                ? estadoCuenta.trim().toUpperCase()
                : null;

        return pacientes.stream()
                .filter(p -> estado == null || p.estado == estado)
                .filter(p -> queryNorm == null
                        || p.nombreCompleto.toLowerCase().contains(queryNorm)
                        || p.codigo.toLowerCase().contains(queryNorm)
                        || (p.telefono != null && p.telefono.toLowerCase().contains(queryNorm)))
                .map(p -> toResponse(
                        p,
                        facturadoPorPaciente.getOrDefault(p.id, BigDecimal.ZERO),
                        cobradoPorPaciente.getOrDefault(p.id, BigDecimal.ZERO)
                ))
                .filter(resp -> estadoCuentaNorm == null || resp.estadoCuenta().equals(estadoCuentaNorm))
                .toList();
    }

    public PacienteDetalleResponse obtenerDetalle(Long id) {
        Paciente paciente = Paciente.findById(id);
        if (paciente == null) {
            throw new NotFoundException("Paciente no encontrado");
        }

        BigDecimal sesionesFacturadas = obtenerTotalIndividual(
                "SELECT COALESCE(SUM(monto_facturado_usd), 0) FROM sesiones WHERE paciente_id = :id",
                id
        );
        BigDecimal pagosCobrados = obtenerTotalIndividual(
                "SELECT COALESCE(SUM(monto_usd), 0) FROM pagos WHERE paciente_id = :id",
                id
        );

        PacienteResponse resumen = toResponse(paciente, sesionesFacturadas, pagosCobrados);
        List<SesionResponse> sesiones = sesionService.listarPorPaciente(id);
        List<PacienteDetalleResponse.PagoResumenItem> pagos = listarPagosResumen(id);

        return new PacienteDetalleResponse(resumen, sesiones, pagos);
    }

    @Transactional
    public PacienteResponse crear(PacienteRequest request) {
        Paciente paciente = new Paciente();
        paciente.codigo = generarCodigoSecuencial();
        aplicarCampos(paciente, request);
        paciente.persist();

        return toResponse(paciente, BigDecimal.ZERO, BigDecimal.ZERO);
    }

    @Transactional
    public ImportarPacientesResponse importarMasivo(List<PacienteRequest> requests) {
        if (requests == null || requests.isEmpty()) {
            return new ImportarPacientesResponse(0, List.of());
        }
        List<PacienteResponse> creados = requests.stream()
                .map(req -> {
                    Paciente paciente = new Paciente();
                    paciente.codigo = generarCodigoSecuencial();
                    aplicarCampos(paciente, req);
                    paciente.persist();
                    return toResponse(paciente, BigDecimal.ZERO, BigDecimal.ZERO);
                })
                .toList();
        return new ImportarPacientesResponse(creados.size(), creados);
    }

    @Transactional
    public PacienteResponse actualizar(Long id, PacienteRequest request) {
        Paciente paciente = Paciente.findById(id);
        if (paciente == null) {
            throw new NotFoundException("Paciente no encontrado");
        }
        aplicarCampos(paciente, request);

        BigDecimal sesionesFacturadas = obtenerTotalIndividual(
                "SELECT COALESCE(SUM(monto_facturado_usd), 0) FROM sesiones WHERE paciente_id = :id",
                id
        );
        BigDecimal pagosCobrados = obtenerTotalIndividual(
                "SELECT COALESCE(SUM(monto_usd), 0) FROM pagos WHERE paciente_id = :id",
                id
        );
        return toResponse(paciente, sesionesFacturadas, pagosCobrados);
    }

    @Transactional
    public PacienteResponse cambiarEstado(Long id, EstadoPaciente nuevoEstado) {
        Paciente paciente = Paciente.findById(id);
        if (paciente == null) {
            throw new NotFoundException("Paciente no encontrado");
        }
        paciente.estado = nuevoEstado;

        BigDecimal sesionesFacturadas = obtenerTotalIndividual(
                "SELECT COALESCE(SUM(monto_facturado_usd), 0) FROM sesiones WHERE paciente_id = :id",
                id
        );
        BigDecimal pagosCobrados = obtenerTotalIndividual(
                "SELECT COALESCE(SUM(monto_usd), 0) FROM pagos WHERE paciente_id = :id",
                id
        );
        return toResponse(paciente, sesionesFacturadas, pagosCobrados);
    }

    private void aplicarCampos(Paciente paciente, PacienteRequest request) {
        paciente.nombreCompleto = request.nombreCompleto().trim();
        paciente.telefono = normalizeBlank(request.telefono());
        paciente.tarifaUsd = request.tarifaUsd().setScale(2, RoundingMode.HALF_UP);
        paciente.estado = request.estado() != null ? request.estado() : EstadoPaciente.ACTIVO;
        paciente.saldoInicialUsd = (request.saldoInicialUsd() != null ? request.saldoInicialUsd() : BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);
        paciente.notas = normalizeBlank(request.notas());
    }

    private String generarCodigoSecuencial() {
        Number nextVal = (Number) em.createNativeQuery("SELECT NEXTVAL('paciente_codigo_seq')").getSingleResult();
        return String.format("PAC-%03d", nextVal.longValue());
    }

    private Map<Long, BigDecimal> obtenerTotalesPorPaciente(String sql) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(sql).getResultList();
        Map<Long, BigDecimal> map = new HashMap<>();
        for (Object[] row : rows) {
            Long pacienteId = ((Number) row[0]).longValue();
            BigDecimal total = toBigDecimal(row[1]);
            map.put(pacienteId, total);
        }
        return map;
    }

    private BigDecimal obtenerTotalIndividual(String sql, Long pacienteId) {
        Object result = em.createNativeQuery(sql)
                .setParameter("id", pacienteId)
                .getSingleResult();
        return toBigDecimal(result);
    }

    private List<PacienteDetalleResponse.PagoResumenItem> listarPagosResumen(Long pacienteId) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                "SELECT id, fecha_pago, metodo_pago, moneda, monto_original, tasa_bcv, monto_usd, referencia "
                        + "FROM pagos WHERE paciente_id = :id ORDER BY fecha_pago DESC, id DESC"
        ).setParameter("id", pacienteId).getResultList();

        return rows.stream().map(row -> new PacienteDetalleResponse.PagoResumenItem(
                ((Number) row[0]).longValue(),
                toLocalDate(row[1]),
                (String) row[2],
                (String) row[3],
                toBigDecimal(row[4]),
                row[5] != null ? toBigDecimal(row[5]).setScale(4, RoundingMode.HALF_UP) : null,
                toBigDecimal(row[6]),
                (String) row[7]
        )).toList();
    }

    private static PacienteResponse toResponse(
            Paciente p,
            BigDecimal sesionesFacturadas,
            BigDecimal pagosCobrados
    ) {
        BigDecimal saldoInicial = p.saldoInicialUsd != null ? p.saldoInicialUsd : BigDecimal.ZERO;
        BigDecimal totalFacturado = saldoInicial.add(sesionesFacturadas).setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalCobrado = pagosCobrados.setScale(2, RoundingMode.HALF_UP);
        BigDecimal saldoPendiente = totalFacturado.subtract(totalCobrado).setScale(2, RoundingMode.HALF_UP);
        String estadoCuenta = saldoPendiente.compareTo(BigDecimal.ZERO) > 0 ? "PENDIENTE" : "AL_DIA";

        return new PacienteResponse(
                p.id,
                p.codigo,
                p.nombreCompleto,
                p.telefono,
                p.tarifaUsd.setScale(2, RoundingMode.HALF_UP),
                p.estado,
                saldoInicial.setScale(2, RoundingMode.HALF_UP),
                p.notas,
                totalFacturado,
                totalCobrado,
                saldoPendiente,
                estadoCuenta,
                p.createdAt,
                p.updatedAt
        );
    }

    private static BigDecimal toBigDecimal(Object value) {
        if (value == null) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        if (value instanceof BigDecimal bd) {
            return bd.setScale(2, RoundingMode.HALF_UP);
        }
        return new BigDecimal(value.toString()).setScale(2, RoundingMode.HALF_UP);
    }

    private static LocalDate toLocalDate(Object value) {
        if (value instanceof LocalDate ld) {
            return ld;
        }
        if (value instanceof Date d) {
            return d.toLocalDate();
        }
        return LocalDate.parse(value.toString());
    }

    private static String normalizeBlank(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
