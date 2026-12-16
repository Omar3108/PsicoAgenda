package com.psicoagenda.tasa;

import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.rest.client.inject.RegisterRestClient;

@RegisterRestClient(configKey = "dolarapi")
@Produces(MediaType.APPLICATION_JSON)
public interface DolarApiClient {

    @GET
    @Path("/v1/dolares/oficial")
    DolarApiResponse obtenerDolarOficial();

    @GET
    @Path("/v1/euros/oficial")
    DolarApiResponse obtenerEuroOficial();

    @GET
    @Path("/v1/dolares/paralelo")
    DolarApiResponse obtenerDolarParalelo();
}
