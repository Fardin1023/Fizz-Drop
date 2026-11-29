package com.fizzdrop.entity;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Entity
@Table(name = "supplier_profiles")
public class SupplierProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "supplier_code", length = 60, unique = true)
    @JsonProperty("supplier_code")
    @JsonAlias({"supplier_code", "supplierCode", "code"})
    private String supplierCode;

    @Column(name = "user_id", nullable = false, unique = true)
    @JsonProperty("user_id")
    @JsonAlias({"user_id", "userId"})
    private Long userId;

    @Column(name = "business_name", nullable = false, length = 150)
    @JsonProperty("business_name")
    @JsonAlias({"business_name", "businessName"})
    private String businessName;

    @Column(name = "trade_license_number", length = 100)
    @JsonProperty("trade_license_number")
    @JsonAlias({"trade_license_number", "tradeLicenseNumber"})
    private String tradeLicenseNumber;

    @Column(name = "primary_district_id", nullable = false)
    @JsonProperty("primary_district_id")
    @JsonAlias({"primary_district_id", "primaryDistrictId", "district_id", "districtId"})
    private Long primaryDistrictId;

    @Lob
    @Column(name = "depot_address")
    @JsonProperty("depot_address")
    @JsonAlias({"depot_address", "depotAddress"})
    private String depotAddress;

    @Column(name = "phone_number", length = 20)
    @JsonProperty("phone_number")
    @JsonAlias({"phone_number", "phoneNumber"})
    private String phoneNumber;

    @Column(name = "default_payment_method", length = 50)
    @JsonProperty("default_payment_method")
    @JsonAlias({"default_payment_method", "defaultPaymentMethod"})
    private String defaultPaymentMethod = "CORPORATE_BANK_TRANSFER";

    @Column(name = "bank_name", length = 100)
    @JsonProperty("bank_name")
    @JsonAlias({"bank_name", "bankName"})
    private String bankName;

    @Column(name = "bank_account_number", length = 100)
    @JsonProperty("bank_account_number")
    @JsonAlias({"bank_account_number", "bankAccountNumber"})
    private String bankAccountNumber;

    @Column(name = "bank_account_name", length = 150)
    @JsonProperty("bank_account_name")
    @JsonAlias({"bank_account_name", "bankAccountName"})
    private String bankAccountName;

    @Column(name = "mobile_banking_number", length = 30)
    @JsonProperty("mobile_banking_number")
    @JsonAlias({"mobile_banking_number", "mobileBankingNumber"})
    private String mobileBankingNumber;

    @Column(name = "wallet_balance", precision = 15, scale = 2)
    @JsonProperty("wallet_balance")
    @JsonAlias({"wallet_balance", "walletBalance"})
    private BigDecimal walletBalance = BigDecimal.ZERO;

    @Column(name = "is_verified", nullable = false)
    @JsonProperty("is_verified")
    @JsonAlias({"is_verified", "isVerified"})
    private Boolean isVerified = false;

    @Column(name = "created_at", nullable = false)
    @JsonProperty("created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    @JsonProperty("updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "division_name", length = 100)
    @JsonProperty("division_name")
    @JsonAlias({"division_name", "divisionName", "division"})
    private String divisionName;

    @Column(name = "covered_district_ids", length = 500)
    @JsonProperty("covered_district_ids")
    @JsonAlias({"covered_district_ids", "coveredDistrictIds"})
    private String coveredDistrictIds;

    @Lob
    @Column(name = "allocated_areas")
    @JsonProperty("allocated_areas")
    @JsonAlias({"allocated_areas", "allocatedAreas"})
    private String allocatedAreas;

    @Column(name = "vat_registration_no", length = 100)
    @JsonProperty("vat_registration_no")
    @JsonAlias({"vat_registration_no", "vatRegistrationNo"})
    private String vatRegistrationNo;

    @Lob
    @Column(name = "application_document")
    @JsonProperty("application_document")
    @JsonAlias({"application_document", "applicationDocument"})
    private String applicationDocument;

    @Column(name = "application_doc_name", length = 255)
    @JsonProperty("application_doc_name")
    @JsonAlias({"application_doc_name", "applicationDocName"})
    private String applicationDocName;

    @Column(name = "application_doc_type", length = 100)
    @JsonProperty("application_doc_type")
    @JsonAlias({"application_doc_type", "applicationDocType"})
    private String applicationDocType;

    @Lob
    @Column(name = "trade_license_document")
    @JsonProperty("trade_license_document")
    @JsonAlias({"trade_license_document", "tradeLicenseDocument"})
    private String tradeLicenseDocument;

    @Column(name = "trade_license_doc_name", length = 255)
    @JsonProperty("trade_license_doc_name")
    @JsonAlias({"trade_license_doc_name", "tradeLicenseDocName"})
    private String tradeLicenseDocName;

    @Column(name = "trade_license_doc_type", length = 100)
    @JsonProperty("trade_license_doc_type")
    @JsonAlias({"trade_license_doc_type", "tradeLicenseDocType"})
    private String tradeLicenseDocType;

    @Lob
    @Column(name = "tin_document")
    @JsonProperty("tin_document")
    @JsonAlias({"tin_document", "tinDocument"})
    private String tinDocument;

    @Column(name = "tin_doc_name", length = 255)
    @JsonProperty("tin_doc_name")
    @JsonAlias({"tin_doc_name", "tinDocName"})
    private String tinDocName;

    @Column(name = "tin_doc_type", length = 100)
    @JsonProperty("tin_doc_type")
    @JsonAlias({"tin_doc_type", "tinDocType"})
    private String tinDocType;

    @Lob
    @Column(name = "bin_document")
    @JsonProperty("bin_document")
    @JsonAlias({"bin_document", "binDocument"})
    private String binDocument;

    @Column(name = "bin_doc_name", length = 255)
    @JsonProperty("bin_doc_name")
    @JsonAlias({"bin_doc_name", "binDocName"})
    private String binDocName;

    @Column(name = "bin_doc_type", length = 100)
    @JsonProperty("bin_doc_type")
    @JsonAlias({"bin_doc_type", "binDocType"})
    private String binDocType;

    @Lob
    @Column(name = "tds_vds_document")
    @JsonProperty("tds_vds_document")
    @JsonAlias({"tds_vds_document", "tdsVdsDocument"})
    private String tdsVdsDocument;

    @Column(name = "tds_vds_doc_name", length = 255)
    @JsonProperty("tds_vds_doc_name")
    @JsonAlias({"tds_vds_doc_name", "tdsVdsDocName"})
    private String tdsVdsDocName;

    @Column(name = "tds_vds_doc_type", length = 100)
    @JsonProperty("tds_vds_doc_type")
    @JsonAlias({"tds_vds_doc_type", "tdsVdsDocType"})
    private String tdsVdsDocType;

    @Column(name = "tds_vds_number", length = 100)
    @JsonProperty("tds_vds_number")
    @JsonAlias({"tds_vds_number", "tdsVdsNumber"})
    private String tdsVdsNumber;

    // Transient helper fields for API JSON serialization
    @Transient
    @JsonProperty("district_name")
    private String districtName;

    @Transient
    @JsonProperty("covered_district_ids_list")
    private List<Long> coveredDistrictIdsList;

    @Transient
    @JsonProperty("assigned_districts")
    private List<Map<String, Object>> assignedDistricts;

    @Transient
    @JsonProperty("user_email")
    private String userEmail;

    public SupplierProfile() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    public SupplierProfile(Long userId, String businessName, Long primaryDistrictId, String depotAddress, String phoneNumber) {
        this();
        this.userId = userId;
        this.businessName = businessName;
        this.primaryDistrictId = primaryDistrictId;
        this.depotAddress = depotAddress;
        this.phoneNumber = phoneNumber;
    }

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (updatedAt == null) updatedAt = LocalDateTime.now();
        if (isVerified == null) isVerified = false;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getSupplierCode() { return supplierCode; }
    public void setSupplierCode(String supplierCode) { this.supplierCode = supplierCode; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public String getBusinessName() { return businessName; }
    public void setBusinessName(String businessName) { this.businessName = businessName; }

    public String getTradeLicenseNumber() { return tradeLicenseNumber; }
    public void setTradeLicenseNumber(String tradeLicenseNumber) { this.tradeLicenseNumber = tradeLicenseNumber; }

    public Long getPrimaryDistrictId() { return primaryDistrictId; }
    public void setPrimaryDistrictId(Long primaryDistrictId) { this.primaryDistrictId = primaryDistrictId; }

    public String getDepotAddress() { return depotAddress; }
    public void setDepotAddress(String depotAddress) { this.depotAddress = depotAddress; }

    public String getPhoneNumber() { return phoneNumber; }
    public void setPhoneNumber(String phoneNumber) { this.phoneNumber = phoneNumber; }

    public Boolean getIsVerified() { return isVerified; }
    public void setIsVerified(Boolean isVerified) { this.isVerified = isVerified; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public String getDistrictName() { return districtName; }
    public void setDistrictName(String districtName) { this.districtName = districtName; }

    public String getDivisionName() { return divisionName; }
    public void setDivisionName(String divisionName) { this.divisionName = divisionName; }

    public String getDefaultPaymentMethod() { return defaultPaymentMethod; }
    public void setDefaultPaymentMethod(String defaultPaymentMethod) { this.defaultPaymentMethod = defaultPaymentMethod; }

    public String getBankName() { return bankName; }
    public void setBankName(String bankName) { this.bankName = bankName; }

    public String getBankAccountNumber() { return bankAccountNumber; }
    public void setBankAccountNumber(String bankAccountNumber) { this.bankAccountNumber = bankAccountNumber; }

    public String getBankAccountName() { return bankAccountName; }
    public void setBankAccountName(String bankAccountName) { this.bankAccountName = bankAccountName; }

    public String getMobileBankingNumber() { return mobileBankingNumber; }
    public void setMobileBankingNumber(String mobileBankingNumber) { this.mobileBankingNumber = mobileBankingNumber; }

    public String getCoveredDistrictIds() { return coveredDistrictIds; }
    public void setCoveredDistrictIds(String coveredDistrictIds) { this.coveredDistrictIds = coveredDistrictIds; }

    public String getAllocatedAreas() { return allocatedAreas; }
    public void setAllocatedAreas(String allocatedAreas) { this.allocatedAreas = allocatedAreas; }

    public List<Long> getCoveredDistrictIdsList() { return coveredDistrictIdsList; }
    public void setCoveredDistrictIdsList(List<Long> coveredDistrictIdsList) { this.coveredDistrictIdsList = coveredDistrictIdsList; }

    public List<Map<String, Object>> getAssignedDistricts() { return assignedDistricts; }
    public void setAssignedDistricts(List<Map<String, Object>> assignedDistricts) { this.assignedDistricts = assignedDistricts; }

    public String getUserEmail() { return userEmail; }
    public void setUserEmail(String userEmail) { this.userEmail = userEmail; }

    public String getVatRegistrationNo() { return vatRegistrationNo; }
    public void setVatRegistrationNo(String vatRegistrationNo) { this.vatRegistrationNo = vatRegistrationNo; }

    public String getApplicationDocument() { return applicationDocument; }
    public void setApplicationDocument(String applicationDocument) { this.applicationDocument = applicationDocument; }

    public String getApplicationDocName() { return applicationDocName; }
    public void setApplicationDocName(String applicationDocName) { this.applicationDocName = applicationDocName; }

    public String getApplicationDocType() { return applicationDocType; }
    public void setApplicationDocType(String applicationDocType) { this.applicationDocType = applicationDocType; }

    public String getTradeLicenseDocument() { return tradeLicenseDocument; }
    public void setTradeLicenseDocument(String tradeLicenseDocument) { this.tradeLicenseDocument = tradeLicenseDocument; }

    public String getTradeLicenseDocName() { return tradeLicenseDocName; }
    public void setTradeLicenseDocName(String tradeLicenseDocName) { this.tradeLicenseDocName = tradeLicenseDocName; }

    public String getTradeLicenseDocType() { return tradeLicenseDocType; }
    public void setTradeLicenseDocType(String tradeLicenseDocType) { this.tradeLicenseDocType = tradeLicenseDocType; }

    public String getTinDocument() { return tinDocument; }
    public void setTinDocument(String tinDocument) { this.tinDocument = tinDocument; }

    public String getTinDocName() { return tinDocName; }
    public void setTinDocName(String tinDocName) { this.tinDocName = tinDocName; }

    public String getTinDocType() { return tinDocType; }
    public void setTinDocType(String tinDocType) { this.tinDocType = tinDocType; }

    public String getBinDocument() { return binDocument; }
    public void setBinDocument(String binDocument) { this.binDocument = binDocument; }

    public String getBinDocName() { return binDocName; }
    public void setBinDocName(String binDocName) { this.binDocName = binDocName; }

    public String getBinDocType() { return binDocType; }
    public void setBinDocType(String binDocType) { this.binDocType = binDocType; }

    public String getTdsVdsDocument() { return tdsVdsDocument; }
    public void setTdsVdsDocument(String tdsVdsDocument) { this.tdsVdsDocument = tdsVdsDocument; }

    public String getTdsVdsDocName() { return tdsVdsDocName; }
    public void setTdsVdsDocName(String tdsVdsDocName) { this.tdsVdsDocName = tdsVdsDocName; }

    public String getTdsVdsDocType() { return tdsVdsDocType; }
    public void setTdsVdsDocType(String tdsVdsDocType) { this.tdsVdsDocType = tdsVdsDocType; }

    public BigDecimal getWalletBalance() { return walletBalance != null ? walletBalance : BigDecimal.ZERO; }
    public void setWalletBalance(BigDecimal walletBalance) { this.walletBalance = walletBalance; }

    public String getTdsVdsNumber() { return tdsVdsNumber; }
    public void setTdsVdsNumber(String tdsVdsNumber) { this.tdsVdsNumber = tdsVdsNumber; }
}
