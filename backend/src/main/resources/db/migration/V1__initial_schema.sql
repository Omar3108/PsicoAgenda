-- V1: Esquema inicial de PsicoAgenda
-- Tablas: usuarios, pacientes, sesiones, pagos, tasas_bcv

CREATE TABLE usuarios (
    id BIGSERIAL PRIMARY KEY,
    email VARCHAR(150) NOT NULL UNIQUE,
    nombre VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(30) NOT NULL DEFAULT 'PSICOLOGA',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE SEQUENCE paciente_codigo_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE pacientes (
    id BIGSERIAL PRIMARY KEY,
    codigo VARCHAR(20) NOT NULL UNIQUE,
    nombre_completo VARCHAR(180) NOT NULL,
    telefono VARCHAR(40),
    tarifa_usd NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    estado VARCHAR(20) NOT NULL DEFAULT 'ACTIVO',
    saldo_inicial_usd NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    notas TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_pacientes_estado CHECK (estado IN ('ACTIVO', 'EN_PAUSA', 'ALTA')),
    CONSTRAINT chk_pacientes_tarifa CHECK (tarifa_usd >= 0)
);

CREATE TABLE sesiones (
    id BIGSERIAL PRIMARY KEY,
    paciente_id BIGINT NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    fecha_hora TIMESTAMP WITH TIME ZONE NOT NULL,
    estado VARCHAR(30) NOT NULL DEFAULT 'PROGRAMADA',
    monto_facturado_usd NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    notas_sesion TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_sesiones_estado CHECK (estado IN ('PROGRAMADA', 'REALIZADA', 'INASISTENCIA', 'CANCELADA_A_TIEMPO')),
    CONSTRAINT chk_sesiones_monto CHECK (monto_facturado_usd >= 0)
);

CREATE TABLE pagos (
    id BIGSERIAL PRIMARY KEY,
    paciente_id BIGINT NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    fecha_pago DATE NOT NULL,
    metodo_pago VARCHAR(30) NOT NULL,
    moneda VARCHAR(10) NOT NULL,
    monto_original NUMERIC(12, 2) NOT NULL,
    tasa_bcv NUMERIC(12, 4),
    monto_usd NUMERIC(12, 2) NOT NULL,
    referencia VARCHAR(120),
    notas TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_pagos_metodo CHECK (metodo_pago IN ('ZELLE', 'PAGO_MOVIL', 'TRANSFERENCIA', 'TARJETA', 'EFECTIVO')),
    CONSTRAINT chk_pagos_moneda CHECK (moneda IN ('USD', 'VES', 'EUR')),
    CONSTRAINT chk_pagos_monto_original CHECK (monto_original > 0),
    CONSTRAINT chk_pagos_monto_usd CHECK (monto_usd > 0),
    CONSTRAINT chk_pagos_tasa_bcv CHECK (tasa_bcv IS NULL OR tasa_bcv > 0)
);

CREATE TABLE tasas_bcv (
    id BIGSERIAL PRIMARY KEY,
    fecha DATE NOT NULL UNIQUE,
    tasa_usd_ves NUMERIC(12, 4) NOT NULL,
    tasa_eur_ves NUMERIC(12, 4),
    fuente VARCHAR(80) NOT NULL DEFAULT 've.dolarapi.com',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_tasas_usd_ves CHECK (tasa_usd_ves > 0),
    CONSTRAINT chk_tasas_eur_ves CHECK (tasa_eur_ves IS NULL OR tasa_eur_ves > 0)
);

CREATE INDEX idx_pacientes_estado ON pacientes(estado);
CREATE INDEX idx_sesiones_paciente_fecha ON sesiones(paciente_id, fecha_hora DESC);
CREATE INDEX idx_sesiones_fecha ON sesiones(fecha_hora);
CREATE INDEX idx_pagos_paciente_fecha ON pagos(paciente_id, fecha_pago DESC);
CREATE INDEX idx_pagos_fecha ON pagos(fecha_pago);
CREATE INDEX idx_tasas_bcv_fecha ON tasas_bcv(fecha DESC);
