package com.fizzdrop.entity;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "supplier_merchandise_allocations")
public class SupplierMerchandiseAllocation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "supplier_id", nullable = false)
    @JsonProperty("supplier_id")
    private Long supplierId;

    @Column(name = "supplier_name", length = 200)
    @JsonProperty("supplier_name")
    private String supplierName;

    @Column(name = "district_id")
    @JsonProperty("district_id")
    private Long districtId;

    @Column(name = "merchandise_id", nullable = false)
    @JsonProperty("merchandise_id")
    private Long merchandiseId;

    @Column(name = "merchandise_name", length = 200)
    @JsonProperty("merchandise_name")
    private String merchandiseName;

    @Column(name = "sku", length = 80)
    @JsonProperty("sku")
    private String sku;

    @Column(name = "quantity", nullable = false)
    @JsonProperty("quantity")
    private Integer quantity;

    @Column(name = "amount_deducted", precision = 12, scale = 2)
    @JsonProperty("amount_deducted")
    private BigDecimal amountDeducted = BigDecimal.ZERO;

    @Column(name = "allocation_type", length = 50)
    @JsonProperty("allocation_type")
    private String allocationType = "SUPERADMIN_FREE_GRANT";

    @Column(name = "reference_code", length = 80)
    @JsonProperty("reference_code")
    private String referenceCode;

    @Column(name = "notes", length = 500)
    @JsonProperty("notes")
    private String notes;

    @Column(name = "created_at")
    @JsonProperty("created_at")
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getSupplierId() { return supplierId; }
    public void setSupplierId(Long supplierId) { this.supplierId = supplierId; }

    public String getSupplierName() { return supplierName; }
    public void setSupplierName(String supplierName) { this.supplierName = supplierName; }

    public Long getDistrictId() { return districtId; }
    public void setDistrictId(Long districtId) { this.districtId = districtId; }

    public Long getMerchandiseId() { return merchandiseId; }
    public void setMerchandiseId(Long merchandiseId) { this.merchandiseId = merchandiseId; }

    public String getMerchandiseName() { return merchandiseName; }
    public void setMerchandiseName(String merchandiseName) { this.merchandiseName = merchandiseName; }

    public String getSku() { return sku; }
    public void setSku(String sku) { this.sku = sku; }

    public Integer getQuantity() { return quantity; }
    public void setQuantity(Integer quantity) { this.quantity = quantity; }

    public BigDecimal getAmountDeducted() { return amountDeducted == null ? BigDecimal.ZERO : amountDeducted; }
    public void setAmountDeducted(BigDecimal amountDeducted) { this.amountDeducted = amountDeducted; }

    public String getAllocationType() { return allocationType; }
    public void setAllocationType(String allocationType) { this.allocationType = allocationType; }

    public String getReferenceCode() { return referenceCode; }
    public void setReferenceCode(String referenceCode) { this.referenceCode = referenceCode; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
