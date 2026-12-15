package com.psicoagenda.paciente;

import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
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
import java.util.List;

@Path("/api/pacientes")
@RolesAllowed("PSICOLOGA")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class PacienteResource {

    @Inject
    PacienteService pacienteService;

    @GET
    public List<PacienteResponse> listar(
            @QueryParam("q") String q,
            @QueryParam("estado") EstadoPaciente estado,
            @QueryParam("estadoCuenta") String estadoCuenta
    ) {
        return pacienteService.listar(q, estado, estadoCuenta);
    }

    @GET
    @Path("/{id}")
    public PacienteDetalleResponse obtenerDetalle(@PathParam("id") Long id) {
        return pacienteService.obtenerDetalle(id);
    }

    @POST
    public Response crear(@Valid PacienteRequest request) {
        PacienteResponse creado = pacienteService.crear(request);
        return Response.status(Response.Status.CREATED).entity(creado).build();
    }

    @POST
    @Path("/importar")
    public Response importar(@Valid List<@Valid PacienteRequest> requests) {
        ImportarPacientesResponse resultado = pacienteService.importarMasivo(requests);
        return Response.status(Response.Status.CREATED).entity(resultado).build();
    }

    @PUT
    @Path("/{id}")
    public PacienteResponse actualizar(@PathParam("id") Long id, @Valid PacienteRequest request) {
        return pacienteService.actualizar(id, request);
    }

    @PATCH
    @Path("/{id}/estado")
    public PacienteResponse cambiarEstado(
            @PathParam("id") Long id,
            @Valid CambiarEstadoPacienteRequest request
    ) {
        return pacienteService.cambiarEstado(id, request.estado());
    }
}
