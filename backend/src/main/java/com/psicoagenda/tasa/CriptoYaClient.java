package com.psicoagenda.tasa;

import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.rest.client.inject.RegisterRestClient;

@RegisterRestClient(configKey = "criptoya")
@Produces(MediaType.APPLICATION_JSON)
public interface CriptoYaClient {

    @GET
    @Path("/api/binancep2p/USDT/VES")
    CriptoYaResponse obtenerBinanceP2pUsdtVes();
}
