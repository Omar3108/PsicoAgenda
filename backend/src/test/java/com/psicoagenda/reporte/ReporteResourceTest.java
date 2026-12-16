package com.psicoagenda.reporte;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import java.math.BigDecimal;
import java.util.Map;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static org.hamcrest.CoreMatchers.is;
import static org.hamcrest.Matchers.comparesEqualTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;

@QuarkusTest
class ReporteResourceTest {

    private String loginAndGetToken() {
        return given()
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "email", "admin@psicoagenda.local",
                        "password", "PsicoAgenda2026!"
                ))
                .when().post("/api/auth/login")
                .then()
                .statusCode(200)
                .extract()
                .path("token");
    }

    @Test
    void testResumenPorRangoDeFechas() {
        String token = loginAndGetToken();

        // Crear paciente con tarifa $50.00
        Integer pacId = given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "nombreCompleto", "Elena Gómez",
                        "tarifaUsd", new BigDecimal("50.00"),
                        "estado", "ACTIVO",
                        "saldoInicialUsd", new BigDecimal("0.00")
                ))
                .when().post("/api/pacientes")
                .then()
                .statusCode(201)
                .extract()
                .path("id");

        // Sesiones en noviembre 2026: 1 REALIZADA ($50), 1 CANCELADA_A_TIEMPO ($0)
        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacId,
                        "fechaHora", "2026-11-10T10:00:00-04:00",
                        "estado", "REALIZADA"
                ))
                .when().post("/api/sesiones")
                .then()
                .statusCode(201);

        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacId,
                        "fechaHora", "2026-11-12T10:00:00-04:00",
                        "estado", "CANCELADA_A_TIEMPO"
                ))
                .when().post("/api/sesiones")
                .then()
                .statusCode(201);

        // Pago en noviembre 2026: $30 por ZELLE
        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacId,
                        "fechaPago", "2026-11-11",
                        "metodoPago", "ZELLE",
                        "moneda", "USD",
                        "montoOriginal", new BigDecimal("30.00")
                ))
                .when().post("/api/pagos")
                .then()
                .statusCode(201);

        // Consultar resumen del período 2026-11-01 a 2026-11-30
        given()
                .header("Authorization", "Bearer " + token)
                .queryParam("desde", "2026-11-01")
                .queryParam("hasta", "2026-11-30")
                .when().get("/api/reportes/resumen")
                .then()
                .statusCode(200)
                .body("desde", is("2026-11-01"))
                .body("hasta", is("2026-11-30"))
                .body("kpis.totalFacturadoPeriodoUsd", comparesEqualTo(50.00f))
                .body("kpis.totalCobradoPeriodoUsd", comparesEqualTo(30.00f))
                .body("kpis.totalSesionesPeriodo", is(2))
                .body("kpis.totalPagosPeriodo", is(1))
                .body("distribucionSesiones.size()", is(4))
                .body("cobrosPorMetodo.size()", is(4))
                .body("cuentasPorPaciente.size()", greaterThanOrEqualTo(1));
    }
}
