package com.psicoagenda.reporte;

import com.psicoagenda.paciente.EstadoPaciente;
import com.psicoagenda.paciente.Paciente;
import com.psicoagenda.pago.MetodoPago;
import com.psicoagenda.pago.Pago;
import com.psicoagenda.sesion.EstadoSesion;
import com.psicoagenda.sesion.Sesion;
import jakarta.enterprise.context.ApplicationScoped;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class ReporteService {

    private static final ZoneId CARACAS_ZONE = ZoneId.of("America/Caracas");

    public ResumenReporteResponse generarResumen(LocalDate desdeParam, LocalDate hastaParam) {
        LocalDate hoy = LocalDate.now(CARACAS_ZONE);
        LocalDate desde = desdeParam != null ? desdeParam : hoy.withDayOfMonth(1);
        LocalDate hasta = hastaParam != null ? hastaParam : hoy.withDayOfMonth(hoy.lengthOfMonth());

        OffsetDateTime desdeDt = desde.atStartOfDay(CARACAS_ZONE).toOffsetDateTime();
        OffsetDateTime hastaDt = hasta.plusDays(1).atStartOfDay(CARACAS_ZONE).toOffsetDateTime().minusNanos(1);

        List<Paciente> pacientes = Paciente.list("ORDER BY codigo ASC");
        List<Sesion> todasSesiones = Sesion.find("SELECT s FROM Sesion s JOIN FETCH s.paciente").list();
        List<Pago> todosPagos = Pago.find("SELECT pg FROM Pago pg JOIN FETCH pg.paciente").list();

        // Acumulados históricos por paciente
        Map<Long, BigDecimal> histFacturadoSesiones = new HashMap<>();
        Map<Long, BigDecimal> histCobradoPagos = new HashMap<>();

        // Acumulados del período por paciente
        Map<Long, Long> sesionesFacturablesPeriodoMap = new HashMap<>();
        Map<Long, BigDecimal> facturadoPeriodoMap = new HashMap<>();
        Map<Long, BigDecimal> cobradoPeriodoMap = new HashMap<>();

        // Distribución de sesiones del período
        Map<EstadoSesion, Long> countPorEstado = new EnumMap<>(EstadoSesion.class);
        Map<EstadoSesion, BigDecimal> montoPorEstado = new EnumMap<>(EstadoSesion.class);
        for (EstadoSesion e : EstadoSesion.values()) {
            countPorEstado.put(e, 0L);
            montoPorEstado.put(e, BigDecimal.ZERO);
        }

        long totalSesionesPeriodo = 0L;
        BigDecimal totalFacturadoPeriodo = BigDecimal.ZERO;

        for (Sesion s : todasSesiones) {
            Long pacId = s.paciente.id;
            BigDecimal monto = s.montoFacturadoUsd != null ? s.montoFacturadoUsd : BigDecimal.ZERO;
            histFacturadoSesiones.merge(pacId, monto, BigDecimal::add);

            if (!s.fechaHora.isBefore(desdeDt) && !s.fechaHora.isAfter(hastaDt)) {
                totalSesionesPeriodo++;
                countPorEstado.merge(s.estado, 1L, Long::sum);
                montoPorEstado.merge(s.estado, monto, BigDecimal::add);
                totalFacturadoPeriodo = totalFacturadoPeriodo.add(monto);

                if (s.estado.facturaTarifa()) {
                    sesionesFacturablesPeriodoMap.merge(pacId, 1L, Long::sum);
                    facturadoPeriodoMap.merge(pacId, monto, BigDecimal::add);
                }
            }
        }

        // Cobros por método en el período
        Map<MetodoPago, Long> countPorMetodo = new EnumMap<>(MetodoPago.class);
        Map<MetodoPago, BigDecimal> montoPorMetodo = new EnumMap<>(MetodoPago.class);
        for (MetodoPago m : MetodoPago.values()) {
            countPorMetodo.put(m, 0L);
            montoPorMetodo.put(m, BigDecimal.ZERO);
        }

        long totalPagosPeriodo = 0L;
        BigDecimal totalCobradoPeriodo = BigDecimal.ZERO;

        for (Pago pg : todosPagos) {
            Long pacId = pg.paciente.id;
            BigDecimal montoUsd = pg.montoUsd != null ? pg.montoUsd : BigDecimal.ZERO;
            histCobradoPagos.merge(pacId, montoUsd, BigDecimal::add);

            if (!pg.fechaPago.isBefore(desde) && !pg.fechaPago.isAfter(hasta)) {
                totalPagosPeriodo++;
                totalCobradoPeriodo = totalCobradoPeriodo.add(montoUsd);
                cobradoPeriodoMap.merge(pacId, montoUsd, BigDecimal::add);
                countPorMetodo.merge(pg.metodoPago, 1L, Long::sum);
                montoPorMetodo.merge(pg.metodoPago, montoUsd, BigDecimal::add);
            }
        }

        // Cuadro 1: Estado de Cuentas por Paciente
        List<ResumenReporteResponse.CuentaPacienteRow> cuentas = new ArrayList<>();
        BigDecimal totalSaldoPendienteAcum = BigDecimal.ZERO;
        BigDecimal totalSaldoAFavorAcum = BigDecimal.ZERO;
        long pacientesActivos = 0L;
        long pacientesConDeuda = 0L;

        for (Paciente p : pacientes) {
            if (p.estado == EstadoPaciente.ACTIVO) {
                pacientesActivos++;
            }

            BigDecimal saldoInicial = p.saldoInicialUsd != null ? p.saldoInicialUsd : BigDecimal.ZERO;
            BigDecimal totalHistFact = saldoInicial.add(histFacturadoSesiones.getOrDefault(p.id, BigDecimal.ZERO))
                    .setScale(2, RoundingMode.HALF_UP);
            BigDecimal totalHistCob = histCobradoPagos.getOrDefault(p.id, BigDecimal.ZERO)
                    .setScale(2, RoundingMode.HALF_UP);
            BigDecimal saldoPendiente = totalHistFact.subtract(totalHistCob).setScale(2, RoundingMode.HALF_UP);

            String estadoCuenta = saldoPendiente.compareTo(BigDecimal.ZERO) > 0 ? "PENDIENTE" : "AL_DIA";
            if (saldoPendiente.compareTo(BigDecimal.ZERO) > 0) {
                totalSaldoPendienteAcum = totalSaldoPendienteAcum.add(saldoPendiente);
                pacientesConDeuda++;
            } else if (saldoPendiente.compareTo(BigDecimal.ZERO) < 0) {
                totalSaldoAFavorAcum = totalSaldoAFavorAcum.add(saldoPendiente.abs());
            }

            cuentas.add(new ResumenReporteResponse.CuentaPacienteRow(
                    p.id,
                    p.codigo,
                    p.nombreCompleto,
                    p.estado,
                    sesionesFacturablesPeriodoMap.getOrDefault(p.id, 0L),
                    facturadoPeriodoMap.getOrDefault(p.id, BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP),
                    cobradoPeriodoMap.getOrDefault(p.id, BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP),
                    totalHistFact,
                    totalHistCob,
                    saldoPendiente,
                    estadoCuenta
            ));
        }

        // Cuadro 2: Distribución de Sesiones
        List<ResumenReporteResponse.DistribucionSesionRow> distribucion = new ArrayList<>();
        for (EstadoSesion e : EstadoSesion.values()) {
            long count = countPorEstado.get(e);
            BigDecimal pct = totalSesionesPeriodo > 0
                    ? BigDecimal.valueOf(count * 100.0 / totalSesionesPeriodo).setScale(1, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
            distribucion.add(new ResumenReporteResponse.DistribucionSesionRow(
                    e,
                    count,
                    pct,
                    montoPorEstado.get(e).setScale(2, RoundingMode.HALF_UP)
            ));
        }

        // Cuadro 3: Cobros por Método de Pago
        List<ResumenReporteResponse.CobroMetodoRow> cobrosPorMetodo = new ArrayList<>();
        for (MetodoPago m : MetodoPago.values()) {
            long count = countPorMetodo.get(m);
            if ((m == MetodoPago.TARJETA || m == MetodoPago.TRANSFERENCIA || m == MetodoPago.EFECTIVO) && count == 0) {
                continue;
            }
            BigDecimal total = montoPorMetodo.get(m).setScale(2, RoundingMode.HALF_UP);
            BigDecimal pct = totalCobradoPeriodo.compareTo(BigDecimal.ZERO) > 0
                    ? total.multiply(BigDecimal.valueOf(100))
                            .divide(totalCobradoPeriodo, 1, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
            cobrosPorMetodo.add(new ResumenReporteResponse.CobroMetodoRow(
                    m,
                    count,
                    total,
                    pct
            ));
        }

        ResumenReporteResponse.KpisResumen kpis = new ResumenReporteResponse.KpisResumen(
                totalFacturadoPeriodo.setScale(2, RoundingMode.HALF_UP),
                totalCobradoPeriodo.setScale(2, RoundingMode.HALF_UP),
                totalSaldoPendienteAcum.setScale(2, RoundingMode.HALF_UP),
                totalSaldoAFavorAcum.setScale(2, RoundingMode.HALF_UP),
                totalSesionesPeriodo,
                totalPagosPeriodo,
                pacientesActivos,
                pacientesConDeuda
        );

        return new ResumenReporteResponse(
                desde,
                hasta,
                kpis,
                cuentas,
                distribucion,
                cobrosPorMetodo
        );
    }
}
