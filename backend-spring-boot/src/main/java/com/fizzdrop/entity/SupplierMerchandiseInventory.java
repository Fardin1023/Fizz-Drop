package com.fizzdrop.entity;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "supplier_merchandise_inventory")
public class SupplierMerchandiseInventory {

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

    @Column(name = "allocated_quantity", nullable = false)
    @JsonProperty("allocated_quantity")
    private Integer allocatedQuantity = 0;

    @Column(name = "current_stock", nullable = false)
    @JsonProperty("current_stock")
    private Integer currentStock = 0;

    @Column(name = "dispatched_quantity", nullable = false)
    @JsonProperty("dispatched_quantity")
    private Integer dispatchedQuantity = 0;

    @Column(name = "updated_at")
    @JsonProperty("updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();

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

    public Integer getAllocatedQuantity() { return allocatedQuantity == null ? 0 : allocatedQuantity; }
    public void setAllocatedQuantity(Integer allocatedQuantity) { this.allocatedQuantity = allocatedQuantity; }

    public Integer getCurrentStock() { return currentStock == null ? 0 : currentStock; }
    public void setCurrentStock(Integer currentStock) { this.currentStock = currentStock; }

    public Integer getDispatchedQuantity() { return dispatchedQuantity == null ? 0 : dispatchedQuantity; }
    public void setDispatchedQuantity(Integer dispatchedQuantity) { this.dispatchedQuantity = dispatchedQuantity; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
