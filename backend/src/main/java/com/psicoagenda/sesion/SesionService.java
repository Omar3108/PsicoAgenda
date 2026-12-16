package com.psicoagenda.sesion;

import com.psicoagenda.paciente.Paciente;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.NotFoundException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class SesionService {

    public List<SesionResponse> listar(
            OffsetDateTime desde,
            OffsetDateTime hasta,
            Long pacienteId,
            EstadoSesion estado
    ) {
        StringBuilder jpql = new StringBuilder("SELECT s FROM Sesion s JOIN FETCH s.paciente p WHERE 1=1");
        Map<String, Object> params = new HashMap<>();

        if (desde != null) {
            jpql.append(" AND s.fechaHora >= :desde");
            params.put("desde", desde);
        }
        if (hasta != null) {
            jpql.append(" AND s.fechaHora <= :hasta");
            params.put("hasta", hasta);
        }
        if (pacienteId != null) {
            jpql.append(" AND p.id = :pacienteId");
            params.put("pacienteId", pacienteId);
        }
        if (estado != null) {
            jpql.append(" AND s.estado = :estado");
            params.put("estado", estado);
        }
        jpql.append(" ORDER BY s.fechaHora ASC");

        List<Sesion> sesiones = Sesion.find(jpql.toString(), params).list();
        return sesiones.stream().map(SesionResponse::from).toList();
    }

    public List<SesionResponse> listarPorPaciente(Long pacienteId) {
        List<Sesion> sesiones = Sesion.find(
                "SELECT s FROM Sesion s JOIN FETCH s.paciente p WHERE p.id = ?1 ORDER BY s.fechaHora DESC",
                pacienteId
        ).list();
        return sesiones.stream().map(SesionResponse::from).toList();
    }

    @Transactional
    public SesionResponse crear(SesionRequest request) {
        Paciente paciente = Paciente.findById(request.pacienteId());
        if (paciente == null) {
            throw new NotFoundException("Paciente no encontrado");
        }

        EstadoSesion estado = request.estado() != null ? request.estado() : EstadoSesion.PROGRAMADA;

        Sesion sesion = new Sesion();
        sesion.paciente = paciente;
        sesion.fechaHora = request.fechaHora();
        sesion.estado = estado;
        sesion.montoFacturadoUsd = calcularMontoFacturado(estado, paciente.tarifaUsd);
        sesion.notasSesion = normalizeBlank(request.notasSesion());
        sesion.persist();

        return SesionResponse.from(sesion);
    }

    @Transactional
    public List<SesionResponse> crearRecurrentes(SesionRecurrenteRequest request) {
        Paciente paciente = Paciente.findById(request.pacienteId());
        if (paciente == null) {
            throw new NotFoundException("Paciente no encontrado");
        }

        EstadoSesion estado = request.estado() != null ? request.estado() : EstadoSesion.PROGRAMADA;
        BigDecimal monto = calcularMontoFacturado(estado, paciente.tarifaUsd);
        String notas = normalizeBlank(request.notasSesion());

        List<SesionResponse> creadas = new ArrayList<>(request.cantidad());
        for (int i = 0; i < request.cantidad(); i++) {
            Sesion sesion = new Sesion();
            sesion.paciente = paciente;
            sesion.fechaHora = request.fechaHoraInicio().plusDays((long) i * request.cadaDias());
            sesion.estado = estado;
            sesion.montoFacturadoUsd = monto;
            sesion.notasSesion = notas;
            sesion.persist();
            creadas.add(SesionResponse.from(sesion));
        }
        return creadas;
    }

    @Transactional
    public SesionResponse actualizar(Long id, SesionRequest request) {
        Sesion sesion = Sesion.findById(id);
        if (sesion == null) {
            throw new NotFoundException("Sesión no encontrada");
        }

        if (!sesion.paciente.id.equals(request.pacienteId())) {
            Paciente nuevoPaciente = Paciente.findById(request.pacienteId());
            if (nuevoPaciente == null) {
                throw new NotFoundException("Paciente no encontrado");
            }
            sesion.paciente = nuevoPaciente;
        }

        EstadoSesion estado = request.estado() != null ? request.estado() : sesion.estado;
        sesion.fechaHora = request.fechaHora();
        sesion.estado = estado;
        sesion.montoFacturadoUsd = calcularMontoFacturado(estado, sesion.paciente.tarifaUsd);
        sesion.notasSesion = normalizeBlank(request.notasSesion());

        return SesionResponse.from(sesion);
    }

    @Transactional
    public SesionResponse cambiarEstado(Long id, EstadoSesion nuevoEstado) {
        Sesion sesion = Sesion.findById(id);
        if (sesion == null) {
            throw new NotFoundException("Sesión no encontrada");
        }

        sesion.estado = nuevoEstado;
        sesion.montoFacturadoUsd = calcularMontoFacturado(nuevoEstado, sesion.paciente.tarifaUsd);

        return SesionResponse.from(sesion);
    }

    @Transactional
    public void eliminar(Long id) {
        Sesion sesion = Sesion.findById(id);
        if (sesion == null) {
            throw new NotFoundException("Sesión no encontrada");
        }
        sesion.delete();
    }

    public static BigDecimal calcularMontoFacturado(EstadoSesion estado, BigDecimal tarifaPaciente) {
        if (estado != null && estado.facturaTarifa()) {
            return (tarifaPaciente != null ? tarifaPaciente : BigDecimal.ZERO)
                    .setScale(2, RoundingMode.HALF_UP);
        }
        return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    }

    private static String normalizeBlank(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
