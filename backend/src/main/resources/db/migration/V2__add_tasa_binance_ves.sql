-- V2: Agregar tasa Binance P2P (USDT/VES) a tasas_bcv

ALTER TABLE tasas_bcv
    ADD COLUMN tasa_binance_ves NUMERIC(12, 4);

ALTER TABLE tasas_bcv
    ADD CONSTRAINT chk_tasas_binance_ves CHECK (tasa_binance_ves IS NULL OR tasa_binance_ves > 0);
