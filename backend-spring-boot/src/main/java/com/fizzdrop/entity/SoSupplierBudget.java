package com.fizzdrop.entity;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "so_supplier_budgets",
    uniqueConstraints = @UniqueConstraint(columnNames = {"sales_officer_id", "supplier_id"})
)
public class SoSupplierBudget {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "sales_officer_id", nullable = false)
    @JsonProperty("sales_officer_id")
    private Long salesOfficerId;

    @Column(name = "supplier_id", nullable = false)
    @JsonProperty("supplier_id")
    private Long supplierId;

    @Column(name = "allocated_budget", nullable = false, precision = 14, scale = 2)
    @JsonProperty("allocated_budget")
    private BigDecimal allocatedBudget = BigDecimal.ZERO;

    @Column(name = "deducted_amount", nullable = false, precision = 14, scale = 2)
    @JsonProperty("deducted_amount")
    private BigDecimal deductedAmount = BigDecimal.ZERO;

    @Column(name = "updated_at")
    @JsonProperty("updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getSalesOfficerId() { return salesOfficerId; }
    public void setSalesOfficerId(Long salesOfficerId) { this.salesOfficerId = salesOfficerId; }

    public Long getSupplierId() { return supplierId; }
    public void setSupplierId(Long supplierId) { this.supplierId = supplierId; }

    public BigDecimal getAllocatedBudget() {
        return allocatedBudget != null ? allocatedBudget : BigDecimal.ZERO;
    }
    public void setAllocatedBudget(BigDecimal allocatedBudget) {
        this.allocatedBudget = allocatedBudget != null ? allocatedBudget : BigDecimal.ZERO;
    }

    public BigDecimal getDeductedAmount() {
        return deductedAmount != null ? deductedAmount : BigDecimal.ZERO;
    }
    public void setDeductedAmount(BigDecimal deductedAmount) {
        this.deductedAmount = deductedAmount != null ? deductedAmount : BigDecimal.ZERO;
    }

    @JsonProperty("remaining_budget")
    public BigDecimal getRemainingBudget() {
        return getAllocatedBudget().subtract(getDeductedAmount());
    }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
