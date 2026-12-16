package com.psicoagenda.tasa;

import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.eclipse.microprofile.rest.client.inject.RestClient;
import org.jboss.logging.Logger;

@ApplicationScoped
public class TasaBcvService {

    private static final Logger LOG = Logger.getLogger(TasaBcvService.class);
    private static final ZoneId CARACAS_ZONE = ZoneId.of("America/Caracas");

    @Inject
    @RestClient
    DolarApiClient dolarApiClient;

    @Inject
    @RestClient
    CriptoYaClient criptoYaClient;

    @ConfigProperty(name = "app.bcv.scheduler-enabled", defaultValue = "true")
    boolean schedulerEnabled;

    public LocalDate hoyVenezuela() {
        return LocalDate.now(CARACAS_ZONE);
    }

    @Scheduled(cron = "0 0 9 * * ?", timeZone = "America/Caracas", identity = "sync-tasa-bcv-diaria")
    void sincronizarTasaDiariaProgramada() {
        if (!schedulerEnabled) {
            return;
        }
        try {
            obtenerTasaActual(true);
        } catch (Exception e) {
            LOG.warnf("No se pudo sincronizar automáticamente la tasa BCV: %s", e.getMessage());
        }
    }

    @Transactional
    public Optional<TasaBcvResponse> obtenerTasaActual(boolean forceRefresh) {
        LocalDate hoy = hoyVenezuela();
        Optional<TasaBcv> existenteHoy = TasaBcv.findByFecha(hoy);

        if (existenteHoy.isPresent() && !forceRefresh) {
            TasaBcv hoyEntity = existenteHoy.get();
            if (hoyEntity.tasaBinanceVes == null && !"MANUAL".equals(hoyEntity.fuente)) {
                BigDecimal binance = consultarTasaBinance();
                if (binance != null) {
                    hoyEntity.tasaBinanceVes = binance;
                    hoyEntity.persist();
                }
            }
            return Optional.of(TasaBcvResponse.from(hoyEntity));
        }

        Optional<TasaBcv> sincronizada = consultarYGuardarDesdeApi(hoy, existenteHoy.orElse(null));
        if (sincronizada.isPresent()) {
            return sincronizada.map(TasaBcvResponse::from);
        }

        if (existenteHoy.isPresent()) {
            return existenteHoy.map(TasaBcvResponse::from);
        }

        return TasaBcv.findLatest().map(TasaBcvResponse::from);
    }

    @Transactional
    public TasaBcvResponse guardarManual(TasaBcvManualRequest request) {
        LocalDate fecha = request.fecha() != null ? request.fecha() : hoyVenezuela();
        TasaBcv entity = TasaBcv.findByFecha(fecha).orElseGet(() -> {
            TasaBcv nueva = new TasaBcv();
            nueva.fecha = fecha;
            return nueva;
        });

        entity.tasaUsdVes = request.tasaUsdVes().setScale(4, RoundingMode.HALF_UP);
        entity.tasaEurVes = request.tasaEurVes() != null
                ? request.tasaEurVes().setScale(4, RoundingMode.HALF_UP)
                : entity.tasaEurVes;
        entity.tasaBinanceVes = request.tasaBinanceVes() != null
                ? request.tasaBinanceVes().setScale(4, RoundingMode.HALF_UP)
                : entity.tasaBinanceVes;
        entity.fuente = "MANUAL";
        entity.persist();

        return TasaBcvResponse.from(entity);
    }

    public List<TasaBcvResponse> listarHistorico(int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 180));
        List<TasaBcv> list = TasaBcv.find("ORDER BY fecha DESC").page(0, safeLimit).list();
        return list.stream().map(TasaBcvResponse::from).toList();
    }

    public Optional<TasaBcv> buscarTasaParaFecha(LocalDate fecha) {
        if (fecha != null) {
            Optional<TasaBcv> exacta = TasaBcv.findByFecha(fecha);
            if (exacta.isPresent()) {
                return exacta;
            }
        }
        return TasaBcv.findLatest();
    }

    private Optional<TasaBcv> consultarYGuardarDesdeApi(LocalDate fecha, TasaBcv existente) {
        try {
            DolarApiResponse usdResp = dolarApiClient.obtenerDolarOficial();
            if (usdResp == null || usdResp.promedio() == null || usdResp.promedio().compareTo(BigDecimal.ZERO) <= 0) {
                return Optional.empty();
            }

            BigDecimal eurVes = null;
            try {
                DolarApiResponse eurResp = dolarApiClient.obtenerEuroOficial();
                if (eurResp != null && eurResp.promedio() != null && eurResp.promedio().compareTo(BigDecimal.ZERO) > 0) {
                    eurVes = eurResp.promedio().setScale(4, RoundingMode.HALF_UP);
                }
            } catch (Exception e) {
                LOG.debugf("Endpoint EUR oficial no disponible en DolarAPI: %s", e.getMessage());
            }

            BigDecimal binanceVes = consultarTasaBinance();

            TasaBcv entity = existente != null ? existente : new TasaBcv();
            entity.fecha = fecha;
            entity.tasaUsdVes = usdResp.promedio().setScale(4, RoundingMode.HALF_UP);
            if (eurVes != null) {
                entity.tasaEurVes = eurVes;
            }
            if (binanceVes != null) {
                entity.tasaBinanceVes = binanceVes;
            }
            entity.fuente = "ve.dolarapi.com";
            entity.persist();

            LOG.infof("Tasas actualizadas (%s): USD/VES=%s, EUR/VES=%s, Binance USDT/VES=%s",
                    fecha, entity.tasaUsdVes, entity.tasaEurVes, entity.tasaBinanceVes);
            return Optional.of(entity);
        } catch (Exception e) {
            LOG.warnf("Fallo al consultar ve.dolarapi.com: %s", e.getMessage());
            return Optional.empty();
        }
    }

    private BigDecimal consultarTasaBinance() {
        try {
            CriptoYaResponse resp = criptoYaClient.obtenerBinanceP2pUsdtVes();
            if (resp != null) {
                BigDecimal venta = resp.bid() != null && resp.bid().compareTo(BigDecimal.ZERO) > 0
                        ? resp.bid()
                        : (resp.totalBid() != null && resp.totalBid().compareTo(BigDecimal.ZERO) > 0
                                ? resp.totalBid()
                                : resp.ask());
                if (venta != null && venta.compareTo(BigDecimal.ZERO) > 0) {
                    return venta.setScale(4, RoundingMode.HALF_UP);
                }
            }
        } catch (Exception e) {
            LOG.debugf("CriptoYa Binance P2P no disponible: %s", e.getMessage());
        }

        try {
            DolarApiResponse paralelo = dolarApiClient.obtenerDolarParalelo();
            if (paralelo != null && paralelo.promedio() != null && paralelo.promedio().compareTo(BigDecimal.ZERO) > 0) {
                return paralelo.promedio().setScale(4, RoundingMode.HALF_UP);
            }
        } catch (Exception e) {
            LOG.debugf("Endpoint paralelo no disponible en DolarAPI: %s", e.getMessage());
        }

        return null;
    }
}
