package com.psicoagenda.tasa;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.math.BigDecimal;

@JsonIgnoreProperties(ignoreUnknown = true)
public record CriptoYaResponse(
        BigDecimal ask,
        BigDecimal totalAsk,
        BigDecimal bid,
        BigDecimal totalBid,
        Long time
) {
}
