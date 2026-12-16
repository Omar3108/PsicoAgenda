package com.psicoagenda.paciente;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import java.math.BigDecimal;
import java.util.Map;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static org.hamcrest.CoreMatchers.is;
import static org.hamcrest.CoreMatchers.startsWith;
import static org.hamcrest.Matchers.comparesEqualTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;

@QuarkusTest
class PacientesYSesionesTest {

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
    void testCrudPacientesYReglasDeFacturacionDeSesiones() {
        String token = loginAndGetToken();

        // 1. Crear paciente con tarifa $40.00
        Integer pacienteId = given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "nombreCompleto", "María Pérez",
                        "telefono", "+58 412-5551234",
                        "tarifaUsd", new BigDecimal("40.00"),
                        "estado", "ACTIVO",
                        "saldoInicialUsd", new BigDecimal("0.00"),
                        "notas", "Sesiones semanales"
                ))
                .when().post("/api/pacientes")
                .then()
                .statusCode(201)
                .body("codigo", startsWith("PAC-"))
                .body("nombreCompleto", is("María Pérez"))
                .body("estadoCuenta", is("AL_DIA"))
                .body("saldoPendienteUsd", comparesEqualTo(0.00f))
                .extract()
                .path("id");

        // 2. Agendar sesión PROGRAMADA -> factura $0.00
        Integer sesionId = given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacienteId,
                        "fechaHora", "2026-12-15T15:00:00-04:00",
                        "estado", "PROGRAMADA",
                        "notasSesion", "Primera consulta"
                ))
                .when().post("/api/sesiones")
                .then()
                .statusCode(201)
                .body("estado", is("PROGRAMADA"))
                .body("montoFacturadoUsd", comparesEqualTo(0.00f))
                .extract()
                .path("id");

        // 3. Cambiar a REALIZADA -> factura tarifa del paciente ($40.00)
        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of("estado", "REALIZADA"))
                .when().patch("/api/sesiones/" + sesionId + "/estado")
                .then()
                .statusCode(200)
                .body("estado", is("REALIZADA"))
                .body("montoFacturadoUsd", comparesEqualTo(40.00f));

        // 4. Ficha del paciente refleja saldo pendiente $40.00 y estado PENDIENTE
        given()
                .header("Authorization", "Bearer " + token)
                .when().get("/api/pacientes/" + pacienteId)
                .then()
                .statusCode(200)
                .body("paciente.totalFacturadoUsd", comparesEqualTo(40.00f))
                .body("paciente.saldoPendienteUsd", comparesEqualTo(40.00f))
                .body("paciente.estadoCuenta", is("PENDIENTE"))
                .body("sesiones.size()", is(1));

        // 5. Cambiar a CANCELADA_A_TIEMPO -> factura $0.00 y paciente vuelve a AL_DIA
        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of("estado", "CANCELADA_A_TIEMPO"))
                .when().patch("/api/sesiones/" + sesionId + "/estado")
                .then()
                .statusCode(200)
                .body("montoFacturadoUsd", comparesEqualTo(0.00f));

        given()
                .header("Authorization", "Bearer " + token)
                .when().get("/api/pacientes/" + pacienteId)
                .then()
                .statusCode(200)
                .body("paciente.saldoPendienteUsd", comparesEqualTo(0.00f))
                .body("paciente.estadoCuenta", is("AL_DIA"));

        // 6. Cambiar a INASISTENCIA -> factura $40.00
        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of("estado", "INASISTENCIA"))
                .when().patch("/api/sesiones/" + sesionId + "/estado")
                .then()
                .statusCode(200)
                .body("montoFacturadoUsd", comparesEqualTo(40.00f));

        // 7. Filtrar sesiones por rango de fechas
        given()
                .header("Authorization", "Bearer " + token)
                .queryParam("desde", "2026-12-15T00:00:00-04:00")
                .queryParam("hasta", "2026-12-15T23:59:59-04:00")
                .when().get("/api/sesiones")
                .then()
                .statusCode(200)
                .body("size()", greaterThanOrEqualTo(1));

        // 8. Eliminar sesión
        given()
                .header("Authorization", "Bearer " + token)
                .when().delete("/api/sesiones/" + sesionId)
                .then()
                .statusCode(204);
    }

    @Test
    void testImportarPacientesConSaldosIniciales() {
        String token = loginAndGetToken();

        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(java.util.List.of(
                        Map.of(
                                "nombreCompleto", "Sofía Méndez",
                                "telefono", "+58 4144004947",
                                "tarifaUsd", new BigDecimal("35.00"),
                                "estado", "ACTIVO",
                                "saldoInicialUsd", new BigDecimal("70.00"),
                                "notas", "2 sesiones pendientes del Excel"
                        ),
                        Map.of(
                                "nombreCompleto", "Lucía Herrera",
                                "telefono", "+34 612345678",
                                "tarifaUsd", new BigDecimal("45.00"),
                                "estado", "ACTIVO",
                                "saldoInicialUsd", new BigDecimal("-45.00"),
                                "notas", "1 sesión pagada por adelantado"
                        )
                ))
                .when().post("/api/pacientes/importar")
                .then()
                .statusCode(201)
                .body("importados", is(2))
                .body("pacientes[0].estadoCuenta", is("PENDIENTE"))
                .body("pacientes[0].saldoPendienteUsd", comparesEqualTo(70.00f))
                .body("pacientes[1].estadoCuenta", is("AL_DIA"))
                .body("pacientes[1].saldoPendienteUsd", comparesEqualTo(-45.00f));
    }

    @Test
    void testCrearSesionesRecurrentesYReprogramarUnaSola() {
        String token = loginAndGetToken();

        Integer pacienteId = given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "nombreCompleto", "Carlos Ramírez",
                        "telefono", "+58 4125551234",
                        "tarifaUsd", new BigDecimal("35.00"),
                        "estado", "ACTIVO"
                ))
                .when().post("/api/pacientes")
                .then()
                .statusCode(201)
                .extract().path("id");

        // Crear 4 sesiones semanales (todos los martes a las 18:00)
        java.util.List<Integer> ids = given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacienteId,
                        "fechaHoraInicio", "2026-12-22T18:00:00-04:00",
                        "cadaDias", 7,
                        "cantidad", 4,
                        "estado", "PROGRAMADA",
                        "notasSesion", "Rutina martes"
                ))
                .when().post("/api/sesiones/recurrentes")
                .then()
                .statusCode(201)
                .body("size()", is(4))
                .extract().path("id");

        // Reprogramar solo la segunda cita de 18:00 a 19:00
        given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "pacienteId", pacienteId,
                        "fechaHora", "2026-12-29T19:00:00-04:00",
                        "estado", "PROGRAMADA",
                        "notasSesion", "Cambio puntual a las 7pm"
                ))
                .when().put("/api/sesiones/" + ids.get(1))
                .then()
                .statusCode(200)
                .body("notasSesion", is("Cambio puntual a las 7pm"));

        // Verificar que siguen existiendo las 4 citas del paciente
        given()
                .header("Authorization", "Bearer " + token)
                .queryParam("pacienteId", pacienteId)
                .when().get("/api/sesiones")
                .then()
                .statusCode(200)
                .body("size()", is(4));
    }
}
