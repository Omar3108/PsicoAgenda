package com.psicoagenda.pago;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static org.hamcrest.CoreMatchers.is;
import static org.hamcrest.Matchers.comparesEqualTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;

@QuarkusTest
class PagosYTasaBcvTest {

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
    void testTasaBcvManualYPagosMultimonedaConSaldoAutomatico() {
        String token = loginAndGetToken();
        String hoy = LocalDate.now(ZoneId.of("America/Caracas")).toString();

        // 1. Guardar tasa BCV + Binance manual para hoy (USD/VES = 60.0000, EUR/VES = 66.0000 -> EUR/USD = 1.1000, Binance = 80.0000)
        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "fecha", hoy,
                        "tasaUsdVes", new BigDecimal("60.0000"),
                        "tasaEurVes", new BigDecimal("66.0000"),
                        "tasaBinanceVes", new BigDecimal("80.0000")
                ))
                .when().put("/api/tasas-bcv/manual")
                .then()
                .statusCode(200)
                .body("fuente", is("MANUAL"))
                .body("tasaUsdVes", comparesEqualTo(60.0000f))
                .body("tasaEurUsd", comparesEqualTo(1.1000f))
                .body("tasaBinanceVes", comparesEqualTo(80.0000f));

        // 2. Consultar tasa actual (debe devolver la guardada hoy en caché)
        given()
                .header("Authorization", "Bearer " + token)
                .when().get("/api/tasas-bcv/actual")
                .then()
                .statusCode(200)
                .body("tasaUsdVes", comparesEqualTo(60.0000f))
                .body("tasaBinanceVes", comparesEqualTo(80.0000f));

        // 3. Crear paciente con tarifa $40.00 y sesión REALIZADA -> deuda $40.00
        Integer pacienteId = given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "nombreCompleto", "Carlos Rodríguez",
                        "telefono", "0414-9876543",
                        "tarifaUsd", new BigDecimal("40.00"),
                        "estado", "ACTIVO",
                        "saldoInicialUsd", new BigDecimal("0.00")
                ))
                .when().post("/api/pacientes")
                .then()
                .statusCode(201)
                .extract()
                .path("id");

        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacienteId,
                        "fechaHora", "2026-12-15T10:00:00-04:00",
                        "estado", "REALIZADA"
                ))
                .when().post("/api/sesiones")
                .then()
                .statusCode(201);

        // 4. Registrar pago en VES (1200 Bs a tasa BCV 60.0000 = $20.00 USD)
        Integer pagoVesId = given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacienteId,
                        "fechaPago", hoy,
                        "metodoPago", "PAGO_MOVIL",
                        "moneda", "VES",
                        "montoOriginal", new BigDecimal("1200.00"),
                        "referencia", "123456"
                ))
                .when().post("/api/pagos")
                .then()
                .statusCode(201)
                .body("tasaBcv", comparesEqualTo(60.0000f))
                .body("montoUsd", comparesEqualTo(20.00f))
                .extract()
                .path("id");

        // Saldo pendiente debe ser $20.00 (PENDIENTE)
        given()
                .header("Authorization", "Bearer " + token)
                .when().get("/api/pacientes/" + pacienteId)
                .then()
                .statusCode(200)
                .body("paciente.totalCobradoUsd", comparesEqualTo(20.00f))
                .body("paciente.saldoPendienteUsd", comparesEqualTo(20.00f))
                .body("paciente.estadoCuenta", is("PENDIENTE"));

        // 5. Registrar pago en USD de $30.00 -> saldo a favor -$10.00 (AL_DIA)
        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacienteId,
                        "fechaPago", hoy,
                        "metodoPago", "ZELLE",
                        "moneda", "USD",
                        "montoOriginal", new BigDecimal("30.00"),
                        "referencia", "ZEL-99"
                ))
                .when().post("/api/pagos")
                .then()
                .statusCode(201)
                .body("montoUsd", comparesEqualTo(30.00f));

        given()
                .header("Authorization", "Bearer " + token)
                .when().get("/api/pacientes/" + pacienteId)
                .then()
                .statusCode(200)
                .body("paciente.totalCobradoUsd", comparesEqualTo(50.00f))
                .body("paciente.saldoPendienteUsd", comparesEqualTo(-10.00f))
                .body("paciente.estadoCuenta", is("AL_DIA"))
                .body("pagos.size()", is(2));

        // 6. Validar reglas de método/moneda (EUR no permitido, PayPal/Binance/Zelle solo USD, Pago Móvil solo VES, Transferencia/Efectivo/Tarjeta deshabilitados)
        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacienteId,
                        "fechaPago", hoy,
                        "metodoPago", "TRANSFERENCIA",
                        "moneda", "VES",
                        "montoOriginal", new BigDecimal("600.00")
                ))
                .when().post("/api/pagos")
                .then()
                .statusCode(400);

        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacienteId,
                        "fechaPago", hoy,
                        "metodoPago", "PAYPAL",
                        "moneda", "VES",
                        "montoOriginal", new BigDecimal("600.00")
                ))
                .when().post("/api/pagos")
                .then()
                .statusCode(400);

        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacienteId,
                        "fechaPago", hoy,
                        "metodoPago", "BINANCE",
                        "moneda", "VES",
                        "montoOriginal", new BigDecimal("600.00")
                ))
                .when().post("/api/pagos")
                .then()
                .statusCode(400);

        // 7. Registrar pago en VES por Pago Móvil usando tasa Binance (800 Bs / 80.0000 = $10.00 USD) y pago USD por PayPal
        Integer pagoBinanceTasaId = given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacienteId,
                        "fechaPago", hoy,
                        "metodoPago", "PAGO_MOVIL",
                        "moneda", "VES",
                        "montoOriginal", new BigDecimal("800.00"),
                        "tasaBcv", new BigDecimal("80.0000")
                ))
                .when().post("/api/pagos")
                .then()
                .statusCode(201)
                .body("tasaBcv", comparesEqualTo(80.0000f))
                .body("montoUsd", comparesEqualTo(10.00f))
                .extract()
                .path("id");

        Integer pagoPaypalId = given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacienteId,
                        "fechaPago", hoy,
                        "metodoPago", "PAYPAL",
                        "moneda", "USD",
                        "montoOriginal", new BigDecimal("5.00")
                ))
                .when().post("/api/pagos")
                .then()
                .statusCode(201)
                .body("montoUsd", comparesEqualTo(5.00f))
                .extract()
                .path("id");

        // 8. Listar pagos y eliminar pagos de prueba
        given()
                .header("Authorization", "Bearer " + token)
                .queryParam("pacienteId", pacienteId)
                .when().get("/api/pagos")
                .then()
                .statusCode(200)
                .body("size()", greaterThanOrEqualTo(4));

        given()
                .header("Authorization", "Bearer " + token)
                .when().delete("/api/pagos/" + pagoPaypalId)
                .then()
                .statusCode(204);

        given()
                .header("Authorization", "Bearer " + token)
                .when().delete("/api/pagos/" + pagoBinanceTasaId)
                .then()
                .statusCode(204);

        given()
                .header("Authorization", "Bearer " + token)
                .when().delete("/api/pagos/" + pagoVesId)
                .then()
                .statusCode(204);

        // Queda solo el pago de $30 -> saldo pendiente = $10.00
        given()
                .header("Authorization", "Bearer " + token)
                .when().get("/api/pacientes/" + pacienteId)
                .then()
                .statusCode(200)
                .body("paciente.saldoPendienteUsd", comparesEqualTo(10.00f))
                .body("paciente.estadoCuenta", is("PENDIENTE"));
    }
}
