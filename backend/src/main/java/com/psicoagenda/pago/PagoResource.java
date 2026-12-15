package com.psicoagenda.pago;

import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.time.LocalDate;
import java.util.List;

@Path("/api/pagos")
@RolesAllowed("PSICOLOGA")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class PagoResource {

    @Inject
    PagoService pagoService;

    @GET
    public List<PagoResponse> listar(
            @QueryParam("desde") String desde,
            @QueryParam("hasta") String hasta,
            @QueryParam("pacienteId") Long pacienteId,
            @QueryParam("metodoPago") MetodoPago metodoPago,
            @QueryParam("moneda") Moneda moneda
    ) {
        LocalDate desdeDate = (desde != null && !desde.isBlank()) ? LocalDate.parse(desde) : null;
        LocalDate hastaDate = (hasta != null && !hasta.isBlank()) ? LocalDate.parse(hasta) : null;
        return pagoService.listar(desdeDate, hastaDate, pacienteId, metodoPago, moneda);
    }

    @POST
    public Response registrar(@Valid PagoRequest request) {
        PagoResponse registrado = pagoService.registrar(request);
        return Response.status(Response.Status.CREATED).entity(registrado).build();
    }

    @DELETE
    @Path("/{id}")
    public Response eliminar(@PathParam("id") Long id) {
        pagoService.eliminar(id);
        return Response.noContent().build();
    }
}
