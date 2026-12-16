package com.psicoagenda.sesion;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.OffsetDateTime;

public record SesionRecurrenteRequest(
        @NotNull(message = "El paciente es obligatorio")
        Long pacienteId,

        @NotNull(message = "La fecha y hora inicial son obligatorias")
        OffsetDateTime fechaHoraInicio,

        @NotNull(message = "La frecuencia en días es obligatoria")
        @Min(value = 1, message = "La frecuencia debe ser al menos 1 día")
        @Max(value = 90, message = "La frecuencia no puede superar 90 días")
        Integer cadaDias,

        @NotNull(message = "La cantidad de sesiones es obligatoria")
        @Min(value = 2, message = "Debe programar al menos 2 sesiones")
        @Max(value = 52, message = "Máximo 52 sesiones por serie")
        Integer cantidad,

        EstadoSesion estado,

        String notasSesion
) {
}
