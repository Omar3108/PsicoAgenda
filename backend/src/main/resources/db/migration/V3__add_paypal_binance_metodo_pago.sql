-- V3: Agregar PAYPAL y BINANCE como métodos de pago en pagos

ALTER TABLE pagos DROP CONSTRAINT chk_pagos_metodo;

ALTER TABLE pagos ADD CONSTRAINT chk_pagos_metodo
    CHECK (metodo_pago IN ('ZELLE', 'PAGO_MOVIL', 'PAYPAL', 'BINANCE', 'TRANSFERENCIA', 'TARJETA', 'EFECTIVO'));
