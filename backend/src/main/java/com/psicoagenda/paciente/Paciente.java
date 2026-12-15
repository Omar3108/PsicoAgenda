package com.psicoagenda.paciente;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Entity
@Table(name = "pacientes")
public class Paciente extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, unique = true, length = 20)
    public String codigo;

    @Column(name = "nombre_completo", nullable = false, length = 180)
    public String nombreCompleto;

    @Column(length = 40)
    public String telefono;

    @Column(name = "tarifa_usd", nullable = false, precision = 12, scale = 2)
    public BigDecimal tarifaUsd = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    public EstadoPaciente estado = EstadoPaciente.ACTIVO;

    @Column(name = "saldo_inicial_usd", nullable = false, precision = 12, scale = 2)
    public BigDecimal saldoInicialUsd = BigDecimal.ZERO;

    @Column(columnDefinition = "TEXT")
    public String notas;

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
        if (tarifaUsd == null) {
            tarifaUsd = BigDecimal.ZERO;
        }
        if (saldoInicialUsd == null) {
            saldoInicialUsd = BigDecimal.ZERO;
        }
        if (estado == null) {
            estado = EstadoPaciente.ACTIVO;
        }
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = OffsetDateTime.now();
    }
}
