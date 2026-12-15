package com.psicoagenda.pago;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record PagoRequest(
        @NotNull(message = "El paciente es obligatorio")
        Long pacienteId,

        LocalDate fechaPago,

        @NotNull(message = "El método de pago es obligatorio")
        MetodoPago metodoPago,

        @NotNull(message = "La moneda es obligatoria")
        Moneda moneda,

        @NotNull(message = "El monto es obligatorio")
        @DecimalMin(value = "0.01", message = "El monto debe ser mayor a 0")
        BigDecimal montoOriginal,

        @DecimalMin(value = "0.0001", message = "La tasa debe ser mayor a 0")
        BigDecimal tasaBcv,

        @Size(max = 120, message = "La referencia no puede superar 120 caracteres")
        String referencia,

        String notas
) {
}
