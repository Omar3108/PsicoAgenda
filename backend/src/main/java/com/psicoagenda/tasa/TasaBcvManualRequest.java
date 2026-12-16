package com.psicoagenda.tasa;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;

public record TasaBcvManualRequest(
        LocalDate fecha,

        @NotNull(message = "La tasa USD/VES es obligatoria")
        @DecimalMin(value = "0.0001", message = "La tasa USD/VES debe ser mayor a 0")
        BigDecimal tasaUsdVes,

        @DecimalMin(value = "0.0001", message = "La tasa EUR/VES debe ser mayor a 0")
        BigDecimal tasaEurVes,

        @DecimalMin(value = "0.0001", message = "La tasa Binance (USDT/VES) debe ser mayor a 0")
        BigDecimal tasaBinanceVes
) {
}
