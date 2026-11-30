package com.fizzdrop.entity;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "psr_allocation_requests")
public class PsrAllocationRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "request_code", nullable = false, unique = true, length = 60)
    @JsonProperty("request_code")
    @JsonAlias({"request_code", "requestCode"})
    private String requestCode;

    @Column(name = "sales_officer_id", nullable = false)
    @JsonProperty("sales_officer_id")
    @JsonAlias({"sales_officer_id", "salesOfficerId"})
    private Long salesOfficerId;

    @Column(name = "sales_officer_name", nullable = false, length = 150)
    @JsonProperty("sales_officer_name")
    @JsonAlias({"sales_officer_name", "salesOfficerName"})
    private String salesOfficerName;

    @Column(name = "sales_officer_code", length = 60)
    @JsonProperty("sales_officer_code")
    @JsonAlias({"sales_officer_code", "salesOfficerCode"})
    private String salesOfficerCode;

    @Column(name = "district_id")
    @JsonProperty("district_id")
    @JsonAlias({"district_id", "districtId"})
    private Long districtId;

    @Column(name = "district_name", length = 100)
    @JsonProperty("district_name")
    @JsonAlias({"district_name", "districtName"})
    private String districtName;

    @Column(name = "city", length = 100)
    private String city;

    @Column(name = "assigned_area", length = 150)
    @JsonProperty("assigned_area")
    @JsonAlias({"assigned_area", "assignedArea"})
    private String assignedArea;

    @Column(name = "sub_route", nullable = false, length = 255)
    @JsonProperty("sub_route")
    @JsonAlias({"sub_route", "subRoute"})
    private String subRoute;

    @Column(name = "vacated_psr_id")
    @JsonProperty("vacated_psr_id")
    @JsonAlias({"vacated_psr_id", "vacatedPsrId"})
    private Long vacatedPsrId;

    @Column(name = "vacated_psr_name", length = 150)
    @JsonProperty("vacated_psr_name")
    @JsonAlias({"vacated_psr_name", "vacatedPsrName"})
    private String vacatedPsrName;

    @Column(name = "asm_id")
    @JsonProperty("asm_id")
    @JsonAlias({"asm_id", "asmId"})
    private Long asmId;

    @Column(name = "asm_name", length = 150)
    @JsonProperty("asm_name")
    @JsonAlias({"asm_name", "asmName"})
    private String asmName;

    @Column(name = "urgency", length = 30, nullable = false)
    private String urgency = "NORMAL";

    @Lob
    @Column(name = "so_notes")
    @JsonProperty("so_notes")
    @JsonAlias({"so_notes", "soNotes"})
    private String soNotes;

    @Lob
    @Column(name = "asm_notes")
    @JsonProperty("asm_notes")
    @JsonAlias({"asm_notes", "asmNotes"})
    private String asmNotes;

    @Column(name = "status", length = 30, nullable = false)
    private String status = "PENDING"; // PENDING, APPROVED, REJECTED

    @Column(name = "allocated_psr_id")
    @JsonProperty("allocated_psr_id")
    @JsonAlias({"allocated_psr_id", "allocatedPsrId"})
    private Long allocatedPsrId;

    @Column(name = "allocated_psr_name", length = 150)
    @JsonProperty("allocated_psr_name")
    @JsonAlias({"allocated_psr_name", "allocatedPsrName"})
    private String allocatedPsrName;

    @Column(name = "created_at", nullable = false)
    @JsonProperty("created_at")
    @JsonAlias({"created_at", "createdAt"})
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    @JsonProperty("updated_at")
    @JsonAlias({"updated_at", "updatedAt"})
    private LocalDateTime updatedAt = LocalDateTime.now();

    public PsrAllocationRequest() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getRequestCode() { return requestCode; }
    public void setRequestCode(String requestCode) { this.requestCode = requestCode; }

    public Long getSalesOfficerId() { return salesOfficerId; }
    public void setSalesOfficerId(Long salesOfficerId) { this.salesOfficerId = salesOfficerId; }

    public String getSalesOfficerName() { return salesOfficerName; }
    public void setSalesOfficerName(String salesOfficerName) { this.salesOfficerName = salesOfficerName; }

    public String getSalesOfficerCode() { return salesOfficerCode; }
    public void setSalesOfficerCode(String salesOfficerCode) { this.salesOfficerCode = salesOfficerCode; }

    public Long getDistrictId() { return districtId; }
    public void setDistrictId(Long districtId) { this.districtId = districtId; }

    public String getDistrictName() { return districtName; }
    public void setDistrictName(String districtName) { this.districtName = districtName; }

    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }

    public String getAssignedArea() { return assignedArea; }
    public void setAssignedArea(String assignedArea) { this.assignedArea = assignedArea; }

    public String getSubRoute() { return subRoute; }
    public void setSubRoute(String subRoute) { this.subRoute = subRoute; }

    public Long getVacatedPsrId() { return vacatedPsrId; }
    public void setVacatedPsrId(Long vacatedPsrId) { this.vacatedPsrId = vacatedPsrId; }

    public String getVacatedPsrName() { return vacatedPsrName; }
    public void setVacatedPsrName(String vacatedPsrName) { this.vacatedPsrName = vacatedPsrName; }

    public Long getAsmId() { return asmId; }
    public void setAsmId(Long asmId) { this.asmId = asmId; }

    public String getAsmName() { return asmName; }
    public void setAsmName(String asmName) { this.asmName = asmName; }

    public String getUrgency() { return urgency; }
    public void setUrgency(String urgency) { this.urgency = urgency; }

    public String getSoNotes() { return soNotes; }
    public void setSoNotes(String soNotes) { this.soNotes = soNotes; }

    public String getAsmNotes() { return asmNotes; }
    public void setAsmNotes(String asmNotes) { this.asmNotes = asmNotes; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Long getAllocatedPsrId() { return allocatedPsrId; }
    public void setAllocatedPsrId(Long allocatedPsrId) { this.allocatedPsrId = allocatedPsrId; }

    public String getAllocatedPsrName() { return allocatedPsrName; }
    public void setAllocatedPsrName(String allocatedPsrName) { this.allocatedPsrName = allocatedPsrName; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
