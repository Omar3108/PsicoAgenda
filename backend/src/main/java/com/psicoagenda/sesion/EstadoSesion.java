package com.psicoagenda.sesion;

public enum EstadoSesion {
    PROGRAMADA,
    REALIZADA,
    INASISTENCIA,
    CANCELADA_A_TIEMPO;

    public boolean facturaTarifa() {
        return this == REALIZADA || this == INASISTENCIA;
    }
}
