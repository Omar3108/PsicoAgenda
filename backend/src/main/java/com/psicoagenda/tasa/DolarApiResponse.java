package com.psicoagenda.tasa;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.math.BigDecimal;

@JsonIgnoreProperties(ignoreUnknown = true)
public record DolarApiResponse(
        String fuente,
        String nombre,
        BigDecimal promedio,
        String fechaActualizacion
) {
}
