package com.fizzdrop.controller;

import com.fizzdrop.dto.ApiResponse;
import com.fizzdrop.entity.*;
import com.fizzdrop.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/access-rights")
@CrossOrigin(origins = "*")
public class AccessRightsController {

    private final SalesOfficerRepository salesOfficerRepository;
    private final SupplierProfileRepository supplierProfileRepository;
    private final PreSalesOfficerRepository preSalesOfficerRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final DistrictRepository districtRepository;
    private final AppNotificationRepository notificationRepository;
    private final JdbcTemplate jdbcTemplate;
    private final com.fizzdrop.service.IncrementalIdService incrementalIdService;

    public AccessRightsController(SalesOfficerRepository salesOfficerRepository,
                                  SupplierProfileRepository supplierProfileRepository,
                                  PreSalesOfficerRepository preSalesOfficerRepository,
                                  UserRepository userRepository,
                                  RoleRepository roleRepository,
                                  DistrictRepository districtRepository,
                                  AppNotificationRepository notificationRepository,
                                  JdbcTemplate jdbcTemplate,
                                  com.fizzdrop.service.IncrementalIdService incrementalIdService) {
        this.salesOfficerRepository = salesOfficerRepository;
        this.supplierProfileRepository = supplierProfileRepository;
        this.preSalesOfficerRepository = preSalesOfficerRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.districtRepository = districtRepository;
        this.notificationRepository = notificationRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.incrementalIdService = incrementalIdService;
    }

    /**
     * Get complete Access Rights overview:
     * - Sales Officers with linked suppliers and assigned PSRs
     * - Suppliers with covered districts and assigned SOs
     * - PSRs with linked SOs and routes
     * - User accounts with role assignments and access levels
     */
    @GetMapping("/overview")
    public ResponseEntity<?> getAccessRightsOverview() {
        try {
            List<SalesOfficer> soList = salesOfficerRepository.findAll();
            List<SupplierProfile> supList = supplierProfileRepository.findAll();
            List<PreSalesOfficer> psrList = preSalesOfficerRepository.findAll();
            List<User> userList = userRepository.findAll();
            List<Role> roleList = roleRepository.findAll();
            List<District> districtList = districtRepository.findAll();

            Map<Long, String> districtMap = districtList.stream()
                    .collect(Collectors.toMap(District::getId, District::getName, (a, b) -> a));

            Map<Long, SupplierProfile> supplierMap = supList.stream()
                    .collect(Collectors.toMap(SupplierProfile::getId, s -> s, (a, b) -> a));

            Map<Long, SalesOfficer> soMap = soList.stream()
                    .collect(Collectors.toMap(SalesOfficer::getId, s -> s, (a, b) -> a));

            Map<Long, String> roleMap = new HashMap<>();
            roleMap.put(1L, "Superadmin");
            roleMap.put(2L, "Outlet");
            roleMap.put(3L, "Supplier");
            roleMap.put(4L, "Manager");
            roleMap.put(5L, "Customer");
            roleMap.put(6L, "SalesOfficer");
            roleMap.put(7L, "PreSalesOfficer");
            roleMap.put(8L, "DeliveryTeam");
            for (Role r : roleList) {
                if (r.getRoleId() != null && r.getRoleName() != null) {
                    roleMap.put(r.getRoleId(), r.getRoleName());
                }
            }

            // Group PSRs by Sales Officer ID
            Map<Long, List<PreSalesOfficer>> psrsBySo = psrList.stream()
                    .filter(p -> p.getSalesOfficerId() != null)
                    .collect(Collectors.groupingBy(PreSalesOfficer::getSalesOfficerId));

            // Format Sales Officers with rich hierarchy
            List<Map<String, Object>> formattedSos = new ArrayList<>();
            for (SalesOfficer so : soList) {
                Map<String, Object> map = new LinkedHashMap<>();
                map.put("id", so.getId());
                map.put("name", so.getName());
                map.put("officer_code", so.getOfficerCode());
                map.put("email", so.getEmail());
                map.put("phone", so.getPhone());
                map.put("city", so.getCity());
                map.put("assigned_area", so.getAssignedArea());
                map.put("district_id", so.getDistrictId());
                map.put("district_name", so.getDistrictId() != null ? districtMap.getOrDefault(so.getDistrictId(), "Dhaka") : "Dhaka");
                map.put("status", so.getStatus() != null ? so.getStatus() : "ACTIVE");
                map.put("monthly_target", so.getMonthlyTarget());
                map.put("user_id", so.getUserId());

                // Primary supplier info
                SupplierProfile primSup = supplierMap.get(so.getSupplierId());
                map.put("supplier_id", so.getSupplierId());
                map.put("supplier_name", primSup != null ? primSup.getBusinessName() : null);
                map.put("primary_supplier_id", so.getSupplierId());
                map.put("primary_supplier_name", primSup != null ? primSup.getBusinessName() : null);
                map.put("primary_supplier_code", primSup != null && primSup.getSupplierCode() != null ? primSup.getSupplierCode() : (primSup != null ? "Supplier-" + (3000 + primSup.getId()) : null));
                map.put("supplier_district", primSup != null && primSup.getPrimaryDistrictId() != null ? districtMap.getOrDefault(primSup.getPrimaryDistrictId(), "") : "");

                // Collect all allocated suppliers (including primary supplier)
                Set<Long> allSupIdsForSo = new LinkedHashSet<>();
                if (so.getSupplierId() != null) {
                    allSupIdsForSo.add(so.getSupplierId());
                }
                if (so.getAllocatedSupplierIds() != null && !so.getAllocatedSupplierIds().trim().isEmpty()) {
                    String[] ids = so.getAllocatedSupplierIds().split(",");
                    for (String sid : ids) {
                        try {
                            if (!sid.trim().isEmpty()) {
                                allSupIdsForSo.add(Long.parseLong(sid.trim()));
                            }
                        } catch (Exception ignored) {}
                    }
                }

                List<Map<String, Object>> allocatedSups = new ArrayList<>();
                for (Long sid : allSupIdsForSo) {
                    SupplierProfile sp = supplierMap.get(sid);
                    if (sp != null) {
                        Map<String, Object> sm = new LinkedHashMap<>();
                        sm.put("id", sp.getId());
                        sm.put("supplier_code", sp.getSupplierCode() != null ? sp.getSupplierCode() : "Supplier-" + (3000 + sp.getId()));
                        sm.put("business_name", sp.getBusinessName());
                        sm.put("district_name", sp.getPrimaryDistrictId() != null ? districtMap.getOrDefault(sp.getPrimaryDistrictId(), "") : "");
                        sm.put("depot_address", sp.getDepotAddress());
                        sm.put("is_primary", sp.getId().equals(so.getSupplierId()));
                        allocatedSups.add(sm);
                    }
                }
                map.put("allocated_suppliers", allocatedSups);
                map.put("associated_suppliers", allocatedSups);
                map.put("supplier_ids", new ArrayList<>(allSupIdsForSo));
                map.put("allocated_supplier_ids", allSupIdsForSo.stream().map(String::valueOf).collect(Collectors.joining(",")));

                // Assigned PSRs under this SO
                List<PreSalesOfficer> subPsrs = psrsBySo.getOrDefault(so.getId(), Collections.emptyList());
                List<Map<String, Object>> psrDetails = subPsrs.stream().map(p -> {
                    Map<String, Object> pm = new LinkedHashMap<>();
                    pm.put("id", p.getId());
                    pm.put("name", p.getName());
                    pm.put("psr_code", p.getPsrCode());
                    pm.put("phone", p.getPhone());
                    pm.put("email", p.getEmail());
                    pm.put("sub_route", p.getSubRoute());
                    pm.put("assigned_area", p.getAssignedArea());
                    pm.put("status", p.getStatus() != null ? p.getStatus() : "ACTIVE");
                    return pm;
                }).collect(Collectors.toList());
                map.put("assigned_psrs", psrDetails);
                map.put("assigned_psr_count", psrDetails.size());

                formattedSos.add(map);
            }

            // Format Suppliers with assigned SO counts
            List<Map<String, Object>> formattedSuppliers = new ArrayList<>();
            for (SupplierProfile sp : supList) {
                Map<String, Object> sm = new LinkedHashMap<>();
                sm.put("id", sp.getId());
                sm.put("supplier_code", sp.getSupplierCode() != null ? sp.getSupplierCode() : "Supplier-" + (3000 + sp.getId()));
                sm.put("user_id", sp.getUserId());
                sm.put("business_name", sp.getBusinessName());
                sm.put("trade_license_number", sp.getTradeLicenseNumber());
                sm.put("primary_district_id", sp.getPrimaryDistrictId());
                sm.put("district_name", sp.getPrimaryDistrictId() != null ? districtMap.getOrDefault(sp.getPrimaryDistrictId(), "Dhaka") : "Dhaka");
                sm.put("depot_address", sp.getDepotAddress());
                sm.put("phone_number", sp.getPhoneNumber());

                // Count SOs attached to this supplier
                List<SalesOfficer> assignedSos = soList.stream()
                        .filter(so -> (so.getSupplierId() != null && so.getSupplierId().equals(sp.getId()))
                                || (so.getAllocatedSupplierIds() != null && Arrays.asList(so.getAllocatedSupplierIds().split(",")).contains(String.valueOf(sp.getId()))))
                        .collect(Collectors.toList());

                sm.put("assigned_so_count", assignedSos.size());
                sm.put("assigned_so_names", assignedSos.stream().map(SalesOfficer::getName).collect(Collectors.toList()));
                formattedSuppliers.add(sm);
            }

            // Format PSRs
            List<Map<String, Object>> formattedPsrs = new ArrayList<>();
            for (PreSalesOfficer psr : psrList) {
                Map<String, Object> pm = new LinkedHashMap<>();
                pm.put("id", psr.getId());
                pm.put("name", psr.getName());
                pm.put("psr_code", psr.getPsrCode());
                pm.put("phone", psr.getPhone());
                pm.put("email", psr.getEmail());
                pm.put("sub_route", psr.getSubRoute());
                pm.put("assigned_area", psr.getAssignedArea());
                pm.put("status", psr.getStatus() != null ? psr.getStatus() : "ACTIVE");
                pm.put("sales_officer_id", psr.getSalesOfficerId());

                SalesOfficer parentSo = soMap.get(psr.getSalesOfficerId());
                pm.put("sales_officer_name", parentSo != null ? parentSo.getName() : "Unassigned SO");
                pm.put("sales_officer_code", parentSo != null ? parentSo.getOfficerCode() : "");

                SupplierProfile sup = (psr.getSupplierId() != null) ? supplierMap.get(psr.getSupplierId()) : (parentSo != null ? supplierMap.get(parentSo.getSupplierId()) : null);
                pm.put("supplier_id", sup != null ? sup.getId() : null);
                pm.put("supplier_name", sup != null ? sup.getBusinessName() : "Unassigned Supplier");

                formattedPsrs.add(pm);
            }

            // Format System Users
            List<Map<String, Object>> formattedUsers = new ArrayList<>();
            for (User u : userList) {
                Map<String, Object> um = new LinkedHashMap<>();
                um.put("user_id", u.getUserId());
                um.put("email", u.getEmail());
                um.put("role_id", u.getRoleId());
                um.put("role_name", roleMap.getOrDefault(u.getRoleId(), "User"));
                um.put("branch_id", u.getBranchId());
                um.put("created_date", u.getCreatedDate());
                um.put("status", "ACTIVE");

                // Match with personnel
                if (u.getEmail().equalsIgnoreCase("superadmin@fizzdrop.com")) {
                    um.put("account_type", "Superadmin Root");
                    um.put("assigned_name", "Global Superadmin");
                } else {
                    Optional<SalesOfficer> matchedSo = soList.stream().filter(s -> u.getUserId().equals(s.getUserId()) || u.getEmail().equalsIgnoreCase(s.getEmail())).findFirst();
                    Optional<SupplierProfile> matchedSup = supList.stream().filter(s -> u.getUserId().equals(s.getUserId())).findFirst();
                    Optional<PreSalesOfficer> matchedPsr = psrList.stream().filter(p -> u.getEmail().equalsIgnoreCase(p.getEmail())).findFirst();

                    if (matchedSo.isPresent()) {
                        um.put("account_type", "Sales Officer");
                        um.put("assigned_name", matchedSo.get().getName());
                        um.put("entity_id", matchedSo.get().getId());
                    } else if (matchedSup.isPresent()) {
                        um.put("account_type", "Regional Supplier");
                        um.put("assigned_name", matchedSup.get().getBusinessName());
                        um.put("entity_id", matchedSup.get().getId());
                    } else if (matchedPsr.isPresent()) {
                        um.put("account_type", "Pre-Sales Officer (PSR)");
                        um.put("assigned_name", matchedPsr.get().getName());
                        um.put("entity_id", matchedPsr.get().getId());
                    } else {
                        um.put("account_type", "Standard User");
                        um.put("assigned_name", u.getEmail().split("@")[0]);
                    }
                }
                formattedUsers.add(um);
            }

            // Stats summary
            Map<String, Object> stats = new HashMap<>();
            stats.put("total_sales_officers", soList.size());
            stats.put("total_suppliers", supList.size());
            stats.put("total_psrs", psrList.size());
            stats.put("total_users", userList.size());
            stats.put("active_officers", soList.stream().filter(s -> "ACTIVE".equalsIgnoreCase(s.getStatus())).count());
            stats.put("active_psrs", psrList.stream().filter(p -> "ACTIVE".equalsIgnoreCase(p.getStatus())).count());

            List<Map<String, Object>> asmList = new ArrayList<>();
            try {
                asmList = jdbcTemplate.query("SELECT id, code, name, district_name, division FROM area_sales_managers ORDER BY id", (rs, rowNum) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", rs.getLong("id"));
                    m.put("code", rs.getString("code"));
                    m.put("name", rs.getString("name"));
                    m.put("district_name", rs.getString("district_name"));
                    m.put("division", rs.getString("division"));
                    return m;
                });
            } catch (Exception ignored) {}

            Map<String, Object> response = new HashMap<>();
            response.put("sales_officers", formattedSos);
            response.put("suppliers", formattedSuppliers);
            response.put("psrs", formattedPsrs);
            response.put("users", formattedUsers);
            response.put("asms", asmList);
            response.put("roles", roleList);
            response.put("districts", districtList);
            response.put("stats", stats);

            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(ApiResponse.fail("Failed to load access rights overview: " + e.getMessage()));
        }
    }

    /**
     * Assign or reassign a Sales Officer's suppliers (supports multiple suppliers).
     * Updates primary supplier_id, allocated_supplier_ids, and optionally syncs child PSR suppliers.
     */
    @PostMapping("/assign-so-supplier")
    @Transactional
    public ResponseEntity<?> assignSoSupplier(@RequestBody Map<String, Object> req) {
        try {
            Long soId = Long.parseLong(req.get("sales_officer_id").toString());
            SalesOfficer so = salesOfficerRepository.findById(soId)
                    .orElseThrow(() -> new RuntimeException("Sales Officer not found with ID: " + soId));

            // Extract primary supplier ID
            Long primarySupId = null;
            if (req.containsKey("primary_supplier_id") && req.get("primary_supplier_id") != null && !req.get("primary_supplier_id").toString().trim().isEmpty()) {
                primarySupId = Long.parseLong(req.get("primary_supplier_id").toString().trim());
            } else if (req.containsKey("supplier_id") && req.get("supplier_id") != null && !req.get("supplier_id").toString().trim().isEmpty()) {
                primarySupId = Long.parseLong(req.get("supplier_id").toString().trim());
            }

            // Extract all allocated supplier IDs (multiple suppliers)
            Set<Long> supplierIds = new LinkedHashSet<>();
            if (req.containsKey("supplier_ids") && req.get("supplier_ids") instanceof List) {
                for (Object idObj : (List<?>) req.get("supplier_ids")) {
                    try {
                        supplierIds.add(Long.parseLong(idObj.toString().trim()));
                    } catch (Exception ignored) {}
                }
            } else if (req.containsKey("allocated_supplier_ids") && req.get("allocated_supplier_ids") != null) {
                Object allocObj = req.get("allocated_supplier_ids");
                if (allocObj instanceof List) {
                    for (Object idObj : (List<?>) allocObj) {
                        try {
                            supplierIds.add(Long.parseLong(idObj.toString().trim()));
                        } catch (Exception ignored) {}
                    }
                } else {
                    String[] parts = allocObj.toString().split(",");
                    for (String part : parts) {
                        try {
                            if (!part.trim().isEmpty()) {
                                supplierIds.add(Long.parseLong(part.trim()));
                            }
                        } catch (Exception ignored) {}
                    }
                }
            }

            if (primarySupId != null) {
                supplierIds.add(primarySupId);
            } else if (!supplierIds.isEmpty()) {
                primarySupId = supplierIds.iterator().next();
            }

            if (primarySupId == null) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("At least one supplier must be assigned to the Sales Officer."));
            }

            final Long finalPrimarySupId = primarySupId;
            SupplierProfile primarySupplier = supplierProfileRepository.findById(finalPrimarySupId)
                    .orElseThrow(() -> new RuntimeException("Primary Supplier not found with ID: " + finalPrimarySupId));

            so.setSupplierId(finalPrimarySupId);
            so.setSupplierName(primarySupplier.getBusinessName());

            String joinedSupplierIds = supplierIds.stream().map(String::valueOf).collect(Collectors.joining(","));
            so.setAllocatedSupplierIds(joinedSupplierIds);
            so.setUpdatedAt(LocalDateTime.now());
            salesOfficerRepository.save(so);

            // Sync all PSRs under this Sales Officer to point to the primary supplier
            boolean syncPsrs = !req.containsKey("sync_psrs") || Boolean.parseBoolean(req.get("sync_psrs").toString());
            if (syncPsrs) {
                List<PreSalesOfficer> psrs = preSalesOfficerRepository.findAll().stream()
                        .filter(p -> p.getSalesOfficerId() != null && p.getSalesOfficerId().equals(soId))
                        .collect(Collectors.toList());
                for (PreSalesOfficer psr : psrs) {
                    psr.setSupplierId(finalPrimarySupId);
                    psr.setSupplierName(primarySupplier.getBusinessName());
                    psr.setUpdatedAt(LocalDateTime.now());
                    preSalesOfficerRepository.save(psr);
                }
            }

            // Create system notification
            try {
                AppNotification notif = new AppNotification();
                notif.setRecipientRole("SUPERADMIN");
                notif.setTitle("Access Rights: SO Suppliers Updated");
                notif.setMessage("Sales Officer " + so.getName() + " now has " + supplierIds.size() + " supplier(s) assigned: primary is " + primarySupplier.getBusinessName() + ".");
                notif.setType("SO_SUPPLIER_ASSIGNED");
                notif.setReferenceId(so.getId());
                notificationRepository.save(notif);
            } catch (Exception ignored) {}

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Sales Officer " + so.getName() + " successfully assigned " + supplierIds.size() + " supplier(s) (Primary: " + primarySupplier.getBusinessName() + ")!",
                    "sales_officer_id", soId,
                    "primary_supplier_id", primarySupId,
                    "primary_supplier_name", primarySupplier.getBusinessName(),
                    "allocated_supplier_ids", joinedSupplierIds,
                    "total_assigned_suppliers", supplierIds.size()
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to assign SO suppliers: " + e.getMessage()));
        }
    }

    /**
     * Quick toggle to add or remove a specific supplier for a Sales Officer.
     */
    @PostMapping("/toggle-so-supplier")
    @Transactional
    public ResponseEntity<?> toggleSoSupplier(@RequestBody Map<String, Object> req) {
        try {
            Long soId = Long.parseLong(req.get("sales_officer_id").toString());
            Long supplierId = Long.parseLong(req.get("supplier_id").toString());

            SalesOfficer so = salesOfficerRepository.findById(soId)
                    .orElseThrow(() -> new RuntimeException("Sales Officer not found with ID: " + soId));

            SupplierProfile supplier = supplierProfileRepository.findById(supplierId)
                    .orElseThrow(() -> new RuntimeException("Supplier not found with ID: " + supplierId));

            Set<Long> ids = new LinkedHashSet<>();
            if (so.getSupplierId() != null) ids.add(so.getSupplierId());
            if (so.getAllocatedSupplierIds() != null && !so.getAllocatedSupplierIds().trim().isEmpty()) {
                for (String part : so.getAllocatedSupplierIds().split(",")) {
                    try {
                        if (!part.trim().isEmpty()) ids.add(Long.parseLong(part.trim()));
                    } catch (Exception ignored) {}
                }
            }

            boolean added;
            if (ids.contains(supplierId)) {
                if (ids.size() <= 1) {
                    return ResponseEntity.badRequest().body(ApiResponse.fail("Cannot remove the only supplier assigned to this Sales Officer."));
                }
                ids.remove(supplierId);
                added = false;
                if (so.getSupplierId().equals(supplierId)) {
                    Long nextPrimary = ids.iterator().next();
                    so.setSupplierId(nextPrimary);
                    supplierProfileRepository.findById(nextPrimary).ifPresent(sp -> so.setSupplierName(sp.getBusinessName()));
                }
            } else {
                ids.add(supplierId);
                added = true;
            }

            String joined = ids.stream().map(String::valueOf).collect(Collectors.joining(","));
            so.setAllocatedSupplierIds(joined);
            so.setUpdatedAt(LocalDateTime.now());
            salesOfficerRepository.save(so);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", (added ? "Added supplier " : "Removed supplier ") + supplier.getBusinessName() + (added ? " to " : " from ") + so.getName() + "!",
                    "action", added ? "ADDED" : "REMOVED",
                    "total_suppliers", ids.size(),
                    "allocated_supplier_ids", joined
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to toggle supplier: " + e.getMessage()));
        }
    }

    /**
     * Assign or reassign a Pre-Sales Officer (PSR) to a Sales Officer.
     */
    @PostMapping("/assign-so-psr")
    @Transactional
    public ResponseEntity<?> assignSoPsr(@RequestBody Map<String, Object> req) {
        try {
            Long psrId = Long.parseLong(req.get("psr_id").toString());
            Long soId = Long.parseLong(req.get("sales_officer_id").toString());

            PreSalesOfficer psr = preSalesOfficerRepository.findById(psrId)
                    .orElseThrow(() -> new RuntimeException("Pre-Sales Officer not found with ID: " + psrId));

            SalesOfficer so = salesOfficerRepository.findById(soId)
                    .orElseThrow(() -> new RuntimeException("Sales Officer not found with ID: " + soId));

            psr.setSalesOfficerId(soId);
            psr.setSalesOfficerName(so.getName());
            psr.setSalesOfficerCode(so.getOfficerCode());
            psr.setAssignedArea(so.getAssignedArea());

            // Inherit supplier from the Sales Officer
            if (so.getSupplierId() != null) {
                psr.setSupplierId(so.getSupplierId());
                supplierProfileRepository.findById(so.getSupplierId())
                        .ifPresent(sp -> psr.setSupplierName(sp.getBusinessName()));
            }

            psr.setUpdatedAt(LocalDateTime.now());
            preSalesOfficerRepository.save(psr);

            try {
                AppNotification notif = new AppNotification();
                notif.setRecipientRole("SUPERADMIN");
                notif.setTitle("Access Rights: PSR Reassigned");
                notif.setMessage("PSR " + psr.getName() + " has been assigned to Sales Officer " + so.getName() + ".");
                notif.setType("PSR_SO_ASSIGNED");
                notif.setReferenceId(psr.getId());
                notificationRepository.save(notif);
            } catch (Exception ignored) {}

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "PSR " + psr.getName() + " successfully assigned to Sales Officer " + so.getName() + " (" + so.getAssignedArea() + ")!",
                    "psr_id", psrId,
                    "sales_officer_id", soId,
                    "sales_officer_name", so.getName()
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to assign PSR to Sales Officer: " + e.getMessage()));
        }
    }

    /**
     * Batch assign multiple PSRs to a Sales Officer.
     */
    @PostMapping("/batch-assign-psrs")
    @Transactional
    public ResponseEntity<?> batchAssignPsrs(@RequestBody Map<String, Object> req) {
        try {
            Long soId = Long.parseLong(req.get("sales_officer_id").toString());
            SalesOfficer so = salesOfficerRepository.findById(soId)
                    .orElseThrow(() -> new RuntimeException("Sales Officer not found with ID: " + soId));

            List<?> rawPsrIds = (List<?>) req.get("psr_ids");
            if (rawPsrIds == null || rawPsrIds.isEmpty()) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("No PSR IDs provided for batch assignment."));
            }

            int count = 0;
            for (Object obj : rawPsrIds) {
                Long psrId = Long.parseLong(obj.toString());
                Optional<PreSalesOfficer> psrOpt = preSalesOfficerRepository.findById(psrId);
                if (psrOpt.isPresent()) {
                    PreSalesOfficer psr = psrOpt.get();
                    psr.setSalesOfficerId(soId);
                    psr.setSalesOfficerName(so.getName());
                    psr.setSalesOfficerCode(so.getOfficerCode());
                    psr.setAssignedArea(so.getAssignedArea());
                    if (so.getSupplierId() != null) {
                        psr.setSupplierId(so.getSupplierId());
                    }
                    psr.setUpdatedAt(LocalDateTime.now());
                    preSalesOfficerRepository.save(psr);
                    count++;
                }
            }

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Successfully batch-assigned " + count + " PSR(s) to Sales Officer " + so.getName() + "!",
                    "assigned_count", count,
                    "sales_officer_name", so.getName()
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to batch assign PSRs: " + e.getMessage()));
        }
    }

    /**
     * Update a user's role and system access level.
     */
    @PostMapping("/update-user-role")
    @Transactional
    public ResponseEntity<?> updateUserRole(@RequestBody Map<String, Object> req) {
        try {
            Long userId = Long.parseLong(req.get("user_id").toString());
            Long roleId = Long.parseLong(req.get("role_id").toString());

            User user = userRepository.findById(userId)
                    .orElseThrow(() -> new RuntimeException("User not found with ID: " + userId));

            user.setRoleId(roleId);
            user.setUpdatedDate(LocalDateTime.now());
            userRepository.save(user);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "User " + user.getEmail() + " role updated to Role ID " + roleId + " successfully!",
                    "user_id", userId,
                    "role_id", roleId
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to update user role: " + e.getMessage()));
        }
    }

    /**
     * Toggle active/suspended status for personnel.
     */
    @PostMapping("/toggle-status")
    @Transactional
    public ResponseEntity<?> toggleStatus(@RequestBody Map<String, Object> req) {
        try {
            String entityType = req.get("entity_type").toString().toUpperCase();
            Long entityId = Long.parseLong(req.get("entity_id").toString());
            String newStatus = req.get("status").toString().toUpperCase();

            if ("SO".equals(entityType) || "SALES_OFFICER".equals(entityType)) {
                SalesOfficer so = salesOfficerRepository.findById(entityId)
                        .orElseThrow(() -> new RuntimeException("Sales Officer not found with ID: " + entityId));
                so.setStatus(newStatus);
                so.setUpdatedAt(LocalDateTime.now());
                salesOfficerRepository.save(so);
            } else if ("PSR".equals(entityType) || "PRE_SALES_OFFICER".equals(entityType)) {
                PreSalesOfficer psr = preSalesOfficerRepository.findById(entityId)
                        .orElseThrow(() -> new RuntimeException("Pre-Sales Officer not found with ID: " + entityId));
                psr.setStatus(newStatus);
                psr.setUpdatedAt(LocalDateTime.now());
                preSalesOfficerRepository.save(psr);
            }

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", entityType + " #" + entityId + " status updated to " + newStatus + " successfully!",
                    "status", newStatus
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to toggle status: " + e.getMessage()));
        }
    }

    /**
     * Unified confirmation endpoint: Superadmin selects SO, Supplier(s), and PSR(s) from dropdowns
     * and saves the access rights assignment to the database in one atomic click.
     */
    @PostMapping("/confirm-assignment")
    @Transactional
    public ResponseEntity<?> confirmAssignment(@RequestBody Map<String, Object> req) {
        try {
            Long soId = Long.parseLong(req.get("sales_officer_id").toString());
            SalesOfficer so = salesOfficerRepository.findById(soId)
                    .orElseThrow(() -> new RuntimeException("Sales Officer not found with ID: " + soId));

            // Suppliers: primary and allocated
            Long primarySupId = null;
            if (req.containsKey("primary_supplier_id") && req.get("primary_supplier_id") != null && !req.get("primary_supplier_id").toString().trim().isEmpty()) {
                primarySupId = Long.parseLong(req.get("primary_supplier_id").toString().trim());
            }

            Set<Long> supplierIds = new LinkedHashSet<>();
            if (req.containsKey("supplier_ids") && req.get("supplier_ids") instanceof List) {
                for (Object idObj : (List<?>) req.get("supplier_ids")) {
                    try {
                        supplierIds.add(Long.parseLong(idObj.toString().trim()));
                    } catch (Exception ignored) {}
                }
            } else if (req.containsKey("supplier_id") && req.get("supplier_id") != null) {
                supplierIds.add(Long.parseLong(req.get("supplier_id").toString().trim()));
            }

            if (primarySupId != null) {
                supplierIds.add(primarySupId);
            } else if (!supplierIds.isEmpty()) {
                primarySupId = supplierIds.iterator().next();
            }

            if (primarySupId == null) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Please select at least one supplier for the Sales Officer."));
            }

            final Long finalPrimarySupId = primarySupId;
            SupplierProfile primarySupplier = supplierProfileRepository.findById(finalPrimarySupId)
                    .orElseThrow(() -> new RuntimeException("Primary Supplier not found with ID: " + finalPrimarySupId));

            so.setSupplierId(finalPrimarySupId);
            so.setSupplierName(primarySupplier.getBusinessName());
            String joinedSupplierIds = supplierIds.stream().map(String::valueOf).collect(Collectors.joining(","));
            so.setAllocatedSupplierIds(joinedSupplierIds);
            so.setUpdatedAt(LocalDateTime.now());
            salesOfficerRepository.save(so);

            // PSRs: assign all selected PSR IDs to this SO
            Set<Long> selectedPsrIds = new LinkedHashSet<>();
            if (req.containsKey("psr_ids") && req.get("psr_ids") instanceof List) {
                for (Object idObj : (List<?>) req.get("psr_ids")) {
                    try {
                        selectedPsrIds.add(Long.parseLong(idObj.toString().trim()));
                    } catch (Exception ignored) {}
                }
            }

            // Assign selected PSRs to this SO
            int assignedPsrCount = 0;
            for (Long psrId : selectedPsrIds) {
                Optional<PreSalesOfficer> psrOpt = preSalesOfficerRepository.findById(psrId);
                if (psrOpt.isPresent()) {
                    PreSalesOfficer psr = psrOpt.get();
                    psr.setSalesOfficerId(so.getId());
                    psr.setSalesOfficerName(so.getName());
                    psr.setSalesOfficerCode(so.getOfficerCode());
                    psr.setAssignedArea(so.getAssignedArea());
                    psr.setSupplierId(finalPrimarySupId);
                    psr.setSupplierName(primarySupplier.getBusinessName());
                    psr.setUpdatedAt(LocalDateTime.now());
                    preSalesOfficerRepository.save(psr);
                    assignedPsrCount++;
                }
            }

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Successfully confirmed and saved access rights for " + so.getName() + " (" + so.getOfficerCode() + ")!",
                    "sales_officer_id", so.getId(),
                    "officer_code", so.getOfficerCode(),
                    "primary_supplier_id", finalPrimarySupId,
                    "primary_supplier_code", primarySupplier.getSupplierCode() != null ? primarySupplier.getSupplierCode() : "Supplier-" + (3000 + primarySupplier.getId()),
                    "allocated_supplier_ids", joinedSupplierIds,
                    "assigned_psrs_count", assignedPsrCount
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to confirm assignment: " + e.getMessage()));
        }
    }

    /**
     * Reseed clean Supplier, SO, and PSR data with incremental IDs:
     * - ASM: ASM-1001..
     * - SO: SO-2001..
     * - Supplier: Supplier-3001..
     * - PSR: PSR-4001..
     * Keeps ASM and RSM seed data intact.
     */
    /**
     * Purge all Supplier, SO, and PSR details from the database (fresh testing state).
     * Keeps ASM and RSM seed data across 64 districts intact with incremental IDs.
     */
    @PostMapping("/purge-all-data")
    public ResponseEntity<?> purgeAllData() {
        try {
            incrementalIdService.purgeSupplierSoPsr();
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Successfully purged all Supplier, Sales Officer, and PSR data for fresh testing. ASM & RSM data kept intact with incremental IDs."
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to purge data: " + e.getMessage()));
        }
    }

    @PostMapping("/reset-clean-data")
    public ResponseEntity<?> resetCleanData() {
        try {
            incrementalIdService.reseedCleanEntities();
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Database successfully reset with incremental IDs: ASM-1001.., SO-2001.., Supplier-3001.., PSR-4001..!"
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to reset clean data: " + e.getMessage()));
        }
    }
}
