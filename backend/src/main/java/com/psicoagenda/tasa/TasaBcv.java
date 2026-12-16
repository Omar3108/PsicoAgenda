package com.psicoagenda.tasa;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Optional;

@Entity
@Table(name = "tasas_bcv")
public class TasaBcv extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, unique = true)
    public LocalDate fecha;

    @Column(name = "tasa_usd_ves", nullable = false, precision = 12, scale = 4)
    public BigDecimal tasaUsdVes;

    @Column(name = "tasa_eur_ves", precision = 12, scale = 4)
    public BigDecimal tasaEurVes;

    @Column(name = "tasa_binance_ves", precision = 12, scale = 4)
    public BigDecimal tasaBinanceVes;

    @Column(nullable = false, length = 80)
    public String fuente = "ve.dolarapi.com";

    @Column(name = "created_at", nullable = false)
    public OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    public OffsetDateTime updatedAt;

    @PrePersist
    void onCreate() {
        OffsetDateTime now = OffsetDateTime.now();
        if (createdAt == null) {
            createdAt = now;
        }
        updatedAt = now;
        if (fuente == null || fuente.isBlank()) {
            fuente = "ve.dolarapi.com";
        }
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = OffsetDateTime.now();
    }

    public static Optional<TasaBcv> findByFecha(LocalDate fecha) {
        return find("fecha", fecha).firstResultOptional();
    }

    public static Optional<TasaBcv> findLatest() {
        return find("ORDER BY fecha DESC").firstResultOptional();
    }
}
