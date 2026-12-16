package com.psicoagenda.pago;

import com.psicoagenda.paciente.Paciente;
import com.psicoagenda.tasa.TasaBcv;
import com.psicoagenda.tasa.TasaBcvService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.NotFoundException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@ApplicationScoped
public class PagoService {

    @Inject
    TasaBcvService tasaBcvService;

    public List<PagoResponse> listar(
            LocalDate desde,
            LocalDate hasta,
            Long pacienteId,
            MetodoPago metodoPago,
            Moneda moneda
    ) {
        StringBuilder jpql = new StringBuilder("SELECT pg FROM Pago pg JOIN FETCH pg.paciente p WHERE 1=1");
        Map<String, Object> params = new HashMap<>();

        if (desde != null) {
            jpql.append(" AND pg.fechaPago >= :desde");
            params.put("desde", desde);
        }
        if (hasta != null) {
            jpql.append(" AND pg.fechaPago <= :hasta");
            params.put("hasta", hasta);
        }
        if (pacienteId != null) {
            jpql.append(" AND p.id = :pacienteId");
            params.put("pacienteId", pacienteId);
        }
        if (metodoPago != null) {
            jpql.append(" AND pg.metodoPago = :metodoPago");
            params.put("metodoPago", metodoPago);
        }
        if (moneda != null) {
            jpql.append(" AND pg.moneda = :moneda");
            params.put("moneda", moneda);
        }
        jpql.append(" ORDER BY pg.fechaPago DESC, pg.id DESC");

        List<Pago> pagos = Pago.find(jpql.toString(), params).list();
        return pagos.stream().map(PagoResponse::from).toList();
    }

    @Transactional
    public PagoResponse registrar(PagoRequest request) {
        Paciente paciente = Paciente.findById(request.pacienteId());
        if (paciente == null) {
            throw new NotFoundException("Paciente no encontrado");
        }

        validarMetodoYMoneda(request.metodoPago(), request.moneda());

        LocalDate fechaPago = request.fechaPago() != null
                ? request.fechaPago()
                : tasaBcvService.hoyVenezuela();

        BigDecimal montoOriginal = request.montoOriginal().setScale(2, RoundingMode.HALF_UP);
        BigDecimal tasaCongelada = null;
        BigDecimal montoUsd;

        if (request.moneda() == Moneda.USD) {
            montoUsd = montoOriginal;
        } else if (request.moneda() == Moneda.VES) {
            BigDecimal tasa = request.tasaBcv();
            if (tasa == null) {
                tasa = tasaBcvService.buscarTasaParaFecha(fechaPago)
                        .map(t -> t.tasaUsdVes)
                        .orElseThrow(() -> new BadRequestException(
                                "Debe indicar la tasa BCV (Bs/USD) para pagos en bolívares"
                        ));
            }
            tasaCongelada = tasa.setScale(4, RoundingMode.HALF_UP);
            montoUsd = montoOriginal.divide(tasaCongelada, 2, RoundingMode.HALF_UP);
        } else {
            // EUR -> tasaBcv representa USD por 1 EUR (ej. 1.0850)
            BigDecimal tasa = request.tasaBcv();
            if (tasa == null) {
                Optional<TasaBcv> ref = tasaBcvService.buscarTasaParaFecha(fechaPago);
                if (ref.isPresent()
                        && ref.get().tasaEurVes != null
                        && ref.get().tasaUsdVes != null
                        && ref.get().tasaUsdVes.compareTo(BigDecimal.ZERO) > 0) {
                    tasa = ref.get().tasaEurVes.divide(ref.get().tasaUsdVes, 4, RoundingMode.HALF_UP);
                } else {
                    throw new BadRequestException(
                            "Debe indicar la tasa de conversión (USD/EUR) para pagos en euros"
                    );
                }
            }
            tasaCongelada = tasa.setScale(4, RoundingMode.HALF_UP);
            montoUsd = montoOriginal.multiply(tasaCongelada).setScale(2, RoundingMode.HALF_UP);
        }

        if (montoUsd.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("El monto equivalente en USD debe ser mayor a $0,00");
        }

        Pago pago = new Pago();
        pago.paciente = paciente;
        pago.fechaPago = fechaPago;
        pago.metodoPago = request.metodoPago();
        pago.moneda = request.moneda();
        pago.montoOriginal = montoOriginal;
        pago.tasaBcv = tasaCongelada;
        pago.montoUsd = montoUsd;
        pago.referencia = normalizeBlank(request.referencia());
        pago.notas = normalizeBlank(request.notas());
        pago.persist();

        return PagoResponse.from(pago);
    }

    @Transactional
    public void eliminar(Long id) {
        Pago pago = Pago.findById(id);
        if (pago == null) {
            throw new NotFoundException("Pago no encontrado");
        }
        pago.delete();
    }

    private static void validarMetodoYMoneda(MetodoPago metodo, Moneda moneda) {
        if (metodo == MetodoPago.TARJETA || metodo == MetodoPago.TRANSFERENCIA || metodo == MetodoPago.EFECTIVO) {
            throw new BadRequestException("Este método de pago no está habilitado");
        }
        if (moneda == Moneda.EUR) {
            throw new BadRequestException("No se reciben pagos en EUR. Registra el pago en USD o VES");
        }
        if (metodo == MetodoPago.PAGO_MOVIL && moneda != Moneda.VES) {
            throw new BadRequestException("Pago Móvil solo admite pagos en VES");
        }
        if ((metodo == MetodoPago.ZELLE || metodo == MetodoPago.PAYPAL || metodo == MetodoPago.BINANCE)
                && moneda != Moneda.USD) {
            throw new BadRequestException("Este método de pago solo admite pagos en USD");
        }
    }

    private static String normalizeBlank(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
