package com.psicoagenda.auth;

import io.smallrye.jwt.build.Jwt;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Duration;
import java.util.Set;
import org.eclipse.microprofile.config.inject.ConfigProperty;

@ApplicationScoped
public class JwtService {

    @ConfigProperty(name = "mp.jwt.verify.issuer")
    String issuer;

    @ConfigProperty(name = "app.auth.jwt-expiration-hours", defaultValue = "24")
    long expirationHours;

    public String generateToken(Usuario usuario) {
        return Jwt.issuer(issuer)
                .subject(usuario.email)
                .upn(usuario.email)
                .groups(Set.of(usuario.rol))
                .claim("userId", usuario.id)
                .claim("nombre", usuario.nombre)
                .expiresIn(Duration.ofHours(expirationHours))
                .sign();
    }

    public long getExpirationSeconds() {
        return Duration.ofHours(expirationHours).toSeconds();
    }
}
