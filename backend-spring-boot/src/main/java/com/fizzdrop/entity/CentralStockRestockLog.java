package com.fizzdrop.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Audit log for Superadmin central inventory restocks, recording previous and updated stock counts.
 */
@Entity
@Table(name = "central_stock_restock_logs")
public class CentralStockRestockLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_id", nullable = false)
    private Long productId;

    @Column(name = "product_name", nullable = false)
    private String productName;

    @Column(nullable = false)
    private String sku;

    @Column(name = "previous_stock", nullable = false)
    private Integer previousStock;

    @Column(name = "added_quantity", nullable = false)
    private Integer addedQuantity;

    @Column(name = "updated_stock", nullable = false)
    private Integer updatedStock;

    @Column(length = 500)
    private String notes;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public CentralStockRestockLog() {
    }

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getProductId() {
        return productId;
    }

    public void setProductId(Long productId) {
        this.productId = productId;
    }

    public String getProductName() {
        return productName;
    }

    public void setProductName(String productName) {
        this.productName = productName;
    }

    public String getSku() {
        return sku;
    }

    public void setSku(String sku) {
        this.sku = sku;
    }

    public Integer getPreviousStock() {
        return previousStock;
    }

    public void setPreviousStock(Integer previousStock) {
        this.previousStock = previousStock;
    }

    public Integer getAddedQuantity() {
        return addedQuantity;
    }

    public void setAddedQuantity(Integer addedQuantity) {
        this.addedQuantity = addedQuantity;
    }

    public Integer getUpdatedStock() {
        return updatedStock;
    }

    public void setUpdatedStock(Integer updatedStock) {
        this.updatedStock = updatedStock;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
