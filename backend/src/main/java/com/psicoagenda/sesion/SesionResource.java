package com.psicoagenda.sesion;

import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PATCH;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.time.OffsetDateTime;
import java.util.List;

@Path("/api/sesiones")
@RolesAllowed("PSICOLOGA")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class SesionResource {

    @Inject
    SesionService sesionService;

    @GET
    public List<SesionResponse> listar(
            @QueryParam("desde") String desde,
            @QueryParam("hasta") String hasta,
            @QueryParam("pacienteId") Long pacienteId,
            @QueryParam("estado") EstadoSesion estado
    ) {
        OffsetDateTime desdeDt = (desde != null && !desde.isBlank()) ? OffsetDateTime.parse(desde) : null;
        OffsetDateTime hastaDt = (hasta != null && !hasta.isBlank()) ? OffsetDateTime.parse(hasta) : null;
        return sesionService.listar(desdeDt, hastaDt, pacienteId, estado);
    }

    @POST
    public Response crear(@Valid SesionRequest request) {
        SesionResponse creada = sesionService.crear(request);
        return Response.status(Response.Status.CREATED).entity(creada).build();
    }

    @POST
    @Path("/recurrentes")
    public Response crearRecurrentes(@Valid SesionRecurrenteRequest request) {
        List<SesionResponse> creadas = sesionService.crearRecurrentes(request);
        return Response.status(Response.Status.CREATED).entity(creadas).build();
    }

    @PUT
    @Path("/{id}")
    public SesionResponse actualizar(@PathParam("id") Long id, @Valid SesionRequest request) {
        return sesionService.actualizar(id, request);
    }

    @PATCH
    @Path("/{id}/estado")
    public SesionResponse cambiarEstado(
            @PathParam("id") Long id,
            @Valid CambiarEstadoSesionRequest request
    ) {
        return sesionService.cambiarEstado(id, request.estado());
    }

    @DELETE
    @Path("/{id}")
    public Response eliminar(@PathParam("id") Long id) {
        sesionService.eliminar(id);
        return Response.noContent().build();
    }
}
