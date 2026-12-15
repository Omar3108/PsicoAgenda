package com.psicoagenda.auth;

import io.quarkus.elytron.security.common.BcryptUtil;
import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.util.Map;
import java.util.Optional;
import org.eclipse.microprofile.jwt.JsonWebToken;

@Path("/api/auth")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class AuthResource {

    @Inject
    JwtService jwtService;

    @Inject
    JsonWebToken jwt;

    @POST
    @Path("/login")
    @PermitAll
    public Response login(@Valid LoginRequest request) {
        Optional<Usuario> maybeUser = Usuario.findByEmailIgnoreCase(request.email());
        if (maybeUser.isEmpty()) {
            return Response.status(Response.Status.UNAUTHORIZED)
                    .entity(Map.of("message", "Credenciales inválidas"))
                    .build();
        }

        Usuario usuario = maybeUser.get();
        if (!BcryptUtil.matches(request.password(), usuario.passwordHash)) {
            return Response.status(Response.Status.UNAUTHORIZED)
                    .entity(Map.of("message", "Credenciales inválidas"))
                    .build();
        }

        String token = jwtService.generateToken(usuario);
        LoginResponse response = new LoginResponse(
                token,
                jwtService.getExpirationSeconds(),
                UserInfo.from(usuario)
        );
        return Response.ok(response).build();
    }

    @GET
    @Path("/me")
    @RolesAllowed("PSICOLOGA")
    public Response me() {
        String email = jwt.getSubject();
        Optional<Usuario> maybeUser = Usuario.findByEmailIgnoreCase(email);
        if (maybeUser.isEmpty()) {
            return Response.status(Response.Status.UNAUTHORIZED)
                    .entity(Map.of("message", "Usuario no encontrado"))
                    .build();
        }
        return Response.ok(UserInfo.from(maybeUser.get())).build();
    }
}
