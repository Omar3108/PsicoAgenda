package com.psicoagenda.tasa;

import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.util.List;
import java.util.Map;

@Path("/api/tasas-bcv")
@RolesAllowed("PSICOLOGA")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class TasaBcvResource {

    @Inject
    TasaBcvService tasaBcvService;

    @GET
    @Path("/actual")
    public Response obtenerActual(@QueryParam("refresh") @DefaultValue("false") boolean refresh) {
        return tasaBcvService.obtenerTasaActual(refresh)
                .map(tasa -> Response.ok(tasa).build())
                .orElseGet(() -> Response.status(Response.Status.NOT_FOUND)
                        .entity(Map.of("message", "No hay tasa BCV registrada todavía. Puedes ingresar una manualmente."))
                        .build());
    }

    @GET
    public List<TasaBcvResponse> listarHistorico(@QueryParam("limit") @DefaultValue("30") int limit) {
        return tasaBcvService.listarHistorico(limit);
    }

    @PUT
    @Path("/manual")
    public TasaBcvResponse guardarManual(@Valid TasaBcvManualRequest request) {
        return tasaBcvService.guardarManual(request);
    }
}
