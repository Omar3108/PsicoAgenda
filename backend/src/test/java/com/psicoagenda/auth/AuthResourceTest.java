package com.psicoagenda.auth;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import java.util.Map;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static org.hamcrest.CoreMatchers.is;
import static org.hamcrest.CoreMatchers.notNullValue;

@QuarkusTest
class AuthResourceTest {

    @Test
    void testLoginAndMeFlow() {
        String token = given()
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "email", "admin@psicoagenda.local",
                        "password", "PsicoAgenda2026!"
                ))
                .when().post("/api/auth/login")
                .then()
                .statusCode(200)
                .body("token", notNullValue())
                .body("user.email", is("admin@psicoagenda.local"))
                .body("user.rol", is("PSICOLOGA"))
                .extract()
                .path("token");

        given()
                .header("Authorization", "Bearer " + token)
                .when().get("/api/auth/me")
                .then()
                .statusCode(200)
                .body("email", is("admin@psicoagenda.local"))
                .body("rol", is("PSICOLOGA"));
    }

    @Test
    void testLoginInvalidPasswordReturns401() {
        given()
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "email", "admin@psicoagenda.local",
                        "password", "wrong-password"
                ))
                .when().post("/api/auth/login")
                .then()
                .statusCode(401);
    }

    @Test
    void testMeWithoutTokenReturns401() {
        given()
                .when().get("/api/auth/me")
                .then()
                .statusCode(401);
    }
}
