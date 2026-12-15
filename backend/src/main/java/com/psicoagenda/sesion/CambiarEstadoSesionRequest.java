package com.psicoagenda.sesion;

import jakarta.validation.constraints.NotNull;

public record CambiarEstadoSesionRequest(
        @NotNull(message = "El estado es obligatorio")
        EstadoSesion estado
) {
}
