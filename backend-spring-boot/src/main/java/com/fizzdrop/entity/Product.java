package com.fizzdrop.entity;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "products")
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "product_id")
    @JsonProperty("product_id")
    @JsonAlias({"product_id", "productId"})
    private Long productId;

    @Column(name = "brand", nullable = false, length = 50)
    @JsonProperty("brand")
    @JsonAlias({"brand", "brand_name", "brandName"})
    private String brand;

    @Column(name = "flavor_variant", nullable = false, length = 50)
    @JsonProperty("flavor_variant")
    @JsonAlias({"flavor_variant", "flavorVariant", "product_name", "productName", "name"})
    private String flavorVariant;

    @Column(name = "packaging", nullable = false, length = 30)
    @JsonProperty("packaging")
    private String packaging;

    @Column(name = "size_volume", nullable = false, length = 20)
    @JsonProperty("size_volume")
    @JsonAlias({"size_volume", "sizeVolume"})
    private String sizeVolume;

    @Column(name = "bottles_per_case")
    @JsonProperty("bottles_per_case")
    @JsonAlias({"bottles_per_case", "bottlesPerCase", "units_per_case", "unitsPerCase"})
    private Integer bottlesPerCase;

    @Column(name = "sku", nullable = false, length = 60)
    @JsonProperty("sku")
    private String sku;

    @Column(name = "base_price", nullable = false, precision = 10, scale = 2)
    @JsonProperty("base_price")
    @JsonAlias({"base_price", "basePrice"})
    private BigDecimal basePrice;

    @Column(name = "supplier_price", precision = 10, scale = 2)
    @JsonProperty("supplier_price")
    @JsonAlias({"supplier_price", "supplierPrice"})
    private BigDecimal supplierPrice;

    @Column(name = "outlet_price", precision = 10, scale = 2)
    @JsonProperty("outlet_price")
    @JsonAlias({"outlet_price", "outletPrice"})
    private BigDecimal outletPrice;

    @Column(name = "retail_price", precision = 10, scale = 2)
    @JsonProperty("retail_price")
    @JsonAlias({"retail_price", "retailPrice"})
    private BigDecimal retailPrice;

    @Column(name = "category", nullable = false, length = 50)
    @JsonProperty("category")
    private String category;

    @Column(name = "expiry_date")
    @JsonProperty("expiry_date")
    @JsonAlias({"expiry_date", "expiryDate", "expiration_date", "expirationDate"})
    private LocalDate expiryDate;

    @Lob
    @Column(name = "image_url")
    @JsonProperty("image_url")
    @JsonAlias({"image_url", "imageUrl"})
    private String imageUrl;

    @Column(name = "is_active")
    @JsonProperty("is_active")
    @JsonAlias({"is_active", "isActive"})
    private Boolean isActive = true;

    @Column(name = "created_by")
    @JsonProperty("created_by")
    @JsonAlias({"created_by", "createdBy"})
    private Long createdBy;

    @Column(name = "created_date", nullable = false)
    @JsonProperty("created_date")
    @JsonAlias({"created_date", "createdDate"})
    private LocalDateTime createdDate;

    @Column(name = "updated_by")
    @JsonProperty("updated_by")
    @JsonAlias({"updated_by", "updatedBy"})
    private Long updatedBy;

    @Column(name = "updated_date", nullable = false)
    @JsonProperty("updated_date")
    @JsonAlias({"updated_date", "updatedDate"})
    private LocalDateTime updatedDate;

    @Transient
    @JsonProperty("total_stock")
    @JsonAlias({"total_stock", "totalStock"})
    private Integer totalStock;

    @Transient
    @JsonProperty("branch_stock")
    @JsonAlias({"branch_stock", "branchStock"})
    private Integer branchStock;

    @Transient
    @JsonProperty("available_outlets")
    @JsonAlias({"available_outlets", "availableOutlets"})
    private java.util.List<java.util.Map<String, Object>> availableOutlets;

    @Transient
    @JsonProperty("initialStockByBranch")
    @JsonAlias({"initialStockByBranch", "initial_stock_by_branch", "branchStocks"})
    private java.util.Map<String, Integer> initialStockByBranch;

    @Transient
    @JsonProperty("central_stock")
    @JsonAlias({"central_stock", "centralStock", "available_central_stock"})
    private Integer centralStock;

    @Transient
    @JsonProperty("supplier_stock")
    @JsonAlias({"supplier_stock", "supplierStock", "regional_stock", "regionalStock"})
    private Integer supplierStock = 0;

    @Transient
    @JsonProperty("depot_breakdown")
    @JsonAlias({"depot_breakdown", "depotBreakdown"})
    private java.util.List<java.util.Map<String, Object>> depotBreakdown;

    public Product() {
        this.createdDate = LocalDateTime.now();
        this.updatedDate = LocalDateTime.now();
    }

    public Product(String brand, String flavorVariant, String packaging, String sizeVolume, String sku, BigDecimal basePrice, String category, String imageUrl) {
        this();
        this.brand = brand;
        this.flavorVariant = flavorVariant;
        this.packaging = packaging;
        this.sizeVolume = sizeVolume;
        this.sku = sku;
        this.basePrice = basePrice;
        this.category = category;
        this.imageUrl = imageUrl;
    }

    @PrePersist
    protected void onCreate() {
        if (createdDate == null) createdDate = LocalDateTime.now();
        if (updatedDate == null) updatedDate = LocalDateTime.now();
        if (expiryDate == null) expiryDate = LocalDate.now().plusMonths(12);
    }

    @PreUpdate
    protected void onUpdate() {
        updatedDate = LocalDateTime.now();
    }

    // Getters and Setters
    public Long getProductId() { return productId; }
    public void setProductId(Long productId) { this.productId = productId; }

    public String getBrand() { return brand; }
    public void setBrand(String brand) { this.brand = brand; }

    public String getFlavorVariant() { return flavorVariant; }
    public void setFlavorVariant(String flavorVariant) { this.flavorVariant = flavorVariant; }

    public String getPackaging() { return packaging; }
    public void setPackaging(String packaging) { this.packaging = packaging; }

    public String getSizeVolume() { return sizeVolume; }
    public void setSizeVolume(String sizeVolume) { this.sizeVolume = sizeVolume; }

    public static int computeDefaultBottlesPerCase(String sizeVolume) {
        if (sizeVolume == null || sizeVolume.trim().isEmpty()) return 24;
        String s = sizeVolume.trim().toLowerCase();
        try {
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("([0-9]+(?:\\.[0-9]+)?)").matcher(s);
            if (!m.find()) return 24;
            double val = Double.parseDouble(m.group(1));
            double ml = s.contains("ml") ? val : (s.contains("l") ? val * 1000.0 : val);
            if (ml <= 600.0) return 24;
            if (Math.abs(ml - 1000.0) < 1.0 || ml <= 1250.0) return 12;
            if (Math.abs(ml - 1500.0) < 1.0 || ml <= 1600.0) return 9;
            return 6; // 1750ml, 2000ml (2L), and larger
        } catch (Exception e) {
            return 24;
        }
    }

    public Integer getBottlesPerCase() {
        return (bottlesPerCase != null && bottlesPerCase > 0)
                ? bottlesPerCase
                : computeDefaultBottlesPerCase(sizeVolume);
    }

    public void setBottlesPerCase(Integer bottlesPerCase) {
        this.bottlesPerCase = bottlesPerCase;
    }

    public String getSku() { return sku; }
    public void setSku(String sku) { this.sku = sku; }

    public BigDecimal getBasePrice() { return basePrice; }
    public void setBasePrice(BigDecimal basePrice) { this.basePrice = basePrice; }

    public BigDecimal getSupplierPrice() {
        return supplierPrice != null ? supplierPrice : basePrice;
    }
    public void setSupplierPrice(BigDecimal supplierPrice) {
        this.supplierPrice = supplierPrice;
    }

    public BigDecimal getOutletPrice() {
        if (outletPrice != null) return outletPrice;
        BigDecimal base = getSupplierPrice();
        return base != null ? base.multiply(BigDecimal.valueOf(1.15)).setScale(2, java.math.RoundingMode.HALF_UP) : null;
    }
    public void setOutletPrice(BigDecimal outletPrice) {
        this.outletPrice = outletPrice;
    }

    public BigDecimal getRetailPrice() {
        if (retailPrice != null) return retailPrice;
        BigDecimal out = getOutletPrice();
        return out != null ? out.multiply(BigDecimal.valueOf(1.15)).setScale(2, java.math.RoundingMode.HALF_UP) : (basePrice != null ? basePrice.multiply(BigDecimal.valueOf(1.30)).setScale(2, java.math.RoundingMode.HALF_UP) : null);
    }
    public void setRetailPrice(BigDecimal retailPrice) {
        this.retailPrice = retailPrice;
    }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }

    public Long getCreatedBy() { return createdBy; }
    public void setCreatedBy(Long createdBy) { this.createdBy = createdBy; }

    public LocalDateTime getCreatedDate() { return createdDate; }
    public void setCreatedDate(LocalDateTime createdDate) { this.createdDate = createdDate; }

    public Long getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(Long updatedBy) { this.updatedBy = updatedBy; }

    public LocalDateTime getUpdatedDate() { return updatedDate; }
    public void setUpdatedDate(LocalDateTime updatedDate) { this.updatedDate = updatedDate; }

    public Integer getTotalStock() { return totalStock; }
    public void setTotalStock(Integer totalStock) { this.totalStock = totalStock; }

    public Integer getBranchStock() { return branchStock; }
    public void setBranchStock(Integer branchStock) { this.branchStock = branchStock; }

    public LocalDate getExpiryDate() { return expiryDate; }
    public void setExpiryDate(LocalDate expiryDate) { this.expiryDate = expiryDate; }

    public java.util.List<java.util.Map<String, Object>> getAvailableOutlets() { return availableOutlets; }
    public void setAvailableOutlets(java.util.List<java.util.Map<String, Object>> availableOutlets) { this.availableOutlets = availableOutlets; }

    public java.util.Map<String, Integer> getInitialStockByBranch() { return initialStockByBranch; }
    public void setInitialStockByBranch(java.util.Map<String, Integer> initialStockByBranch) { this.initialStockByBranch = initialStockByBranch; }

    public Integer getCentralStock() { return centralStock; }
    public void setCentralStock(Integer centralStock) { this.centralStock = centralStock; }

    public Integer getSupplierStock() { return supplierStock; }
    public void setSupplierStock(Integer supplierStock) { this.supplierStock = supplierStock; }

    public java.util.List<java.util.Map<String, Object>> getDepotBreakdown() { return depotBreakdown; }
    public void setDepotBreakdown(java.util.List<java.util.Map<String, Object>> depotBreakdown) { this.depotBreakdown = depotBreakdown; }

    public Boolean getIsActive() { return isActive == null ? Boolean.TRUE : isActive; }
    public void setIsActive(Boolean isActive) { this.isActive = isActive == null ? Boolean.TRUE : isActive; }
}
