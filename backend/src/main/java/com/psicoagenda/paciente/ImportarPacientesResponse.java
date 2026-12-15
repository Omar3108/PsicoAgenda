package com.psicoagenda.paciente;

import java.util.List;

public record ImportarPacientesResponse(
        int importados,
        List<PacienteResponse> pacientes
) {
}
