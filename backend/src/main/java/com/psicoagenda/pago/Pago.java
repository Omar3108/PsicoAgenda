package com.psicoagenda.pago;

import com.psicoagenda.paciente.Paciente;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

@Entity
@Table(name = "pagos")
public class Pago extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "paciente_id", nullable = false)
    public Paciente paciente;

    @Column(name = "fecha_pago", nullable = false)
    public LocalDate fechaPago;

    @Enumerated(EnumType.STRING)
    @Column(name = "metodo_pago", nullable = false, length = 30)
    public MetodoPago metodoPago;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    public Moneda moneda;

    @Column(name = "monto_original", nullable = false, precision = 12, scale = 2)
    public BigDecimal montoOriginal;

    @Column(name = "tasa_bcv", precision = 12, scale = 4)
    public BigDecimal tasaBcv;

    @Column(name = "monto_usd", nullable = false, precision = 12, scale = 2)
    public BigDecimal montoUsd;

    @Column(length = 120)
    public String referencia;

    @Column(columnDefinition = "TEXT")
    public String notas;

    @Column(name = "created_at", nullable = false)
    public OffsetDateTime createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = OffsetDateTime.now();
        }
    }
}
