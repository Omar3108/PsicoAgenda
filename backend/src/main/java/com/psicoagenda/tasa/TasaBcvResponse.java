package com.psicoagenda.tasa;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.OffsetDateTime;

public record TasaBcvResponse(
        Long id,
        LocalDate fecha,
        BigDecimal tasaUsdVes,
        BigDecimal tasaEurVes,
        BigDecimal tasaEurUsd,
        BigDecimal tasaBinanceVes,
        String fuente,
        OffsetDateTime updatedAt
) {
    public static TasaBcvResponse from(TasaBcv entity) {
        BigDecimal eurUsd = null;
        if (entity.tasaEurVes != null
                && entity.tasaUsdVes != null
                && entity.tasaUsdVes.compareTo(BigDecimal.ZERO) > 0) {
            eurUsd = entity.tasaEurVes.divide(entity.tasaUsdVes, 4, RoundingMode.HALF_UP);
        }
        return new TasaBcvResponse(
                entity.id,
                entity.fecha,
                entity.tasaUsdVes.setScale(4, RoundingMode.HALF_UP),
                entity.tasaEurVes != null ? entity.tasaEurVes.setScale(4, RoundingMode.HALF_UP) : null,
                eurUsd,
                entity.tasaBinanceVes != null ? entity.tasaBinanceVes.setScale(4, RoundingMode.HALF_UP) : null,
                entity.fuente,
                entity.updatedAt
        );
    }
}
