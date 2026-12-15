package com.psicoagenda.reporte;

import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import java.time.LocalDate;

@Path("/api/reportes")
@RolesAllowed("PSICOLOGA")
@Produces(MediaType.APPLICATION_JSON)
public class ReporteResource {

    @Inject
    ReporteService reporteService;

    @GET
    @Path("/resumen")
    public ResumenReporteResponse obtenerResumen(
            @QueryParam("desde") String desde,
            @QueryParam("hasta") String hasta
    ) {
        LocalDate desdeDate = (desde != null && !desde.isBlank()) ? LocalDate.parse(desde) : null;
        LocalDate hastaDate = (hasta != null && !hasta.isBlank()) ? LocalDate.parse(hasta) : null;
        return reporteService.generarResumen(desdeDate, hastaDate);
    }
}
