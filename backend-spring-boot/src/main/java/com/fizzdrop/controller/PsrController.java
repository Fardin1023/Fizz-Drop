package com.fizzdrop.controller;

import com.fizzdrop.dto.ApiResponse;
import com.fizzdrop.entity.*;
import com.fizzdrop.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.core.type.TypeReference;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/psr")
@CrossOrigin(origins = "*")
public class PsrController {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final PreSalesOfficerRepository psrRepository;
    private final SalesOfficerRepository salesOfficerRepository;
    private final OutletRepository outletRepository;
    private final ProductRepository productRepository;
    private final AppNotificationRepository notificationRepository;
    private final ShopInventoryRepository inventoryRepository;
    private final DistrictInventoryRepository districtInventoryRepository;
    private final SupplierProfileRepository supplierProfileRepository;
    private final JdbcTemplate jdbcTemplate;
    private final com.fizzdrop.service.IncrementalIdService incrementalIdService;

    public PsrController(PreSalesOfficerRepository psrRepository,
                         SalesOfficerRepository salesOfficerRepository,
                         OutletRepository outletRepository,
                         ProductRepository productRepository,
                         AppNotificationRepository notificationRepository,
                         ShopInventoryRepository inventoryRepository,
                         DistrictInventoryRepository districtInventoryRepository,
                         SupplierProfileRepository supplierProfileRepository,
                         JdbcTemplate jdbcTemplate,
                         com.fizzdrop.service.IncrementalIdService incrementalIdService) {
        this.psrRepository = psrRepository;
        this.salesOfficerRepository = salesOfficerRepository;
        this.outletRepository = outletRepository;
        this.productRepository = productRepository;
        this.notificationRepository = notificationRepository;
        this.inventoryRepository = inventoryRepository;
        this.districtInventoryRepository = districtInventoryRepository;
        this.supplierProfileRepository = supplierProfileRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.incrementalIdService = incrementalIdService;
    }

    /**
     * Get all Pre-Sales Officers with their assigned Sales Officer, outlet count, and order stats.
     */
    @GetMapping("/all")
    public ResponseEntity<List<PreSalesOfficer>> getAllPsrs() {
        List<PreSalesOfficer> psrs = psrRepository.findAll();
        enrichPsrs(psrs);
        return ResponseEntity.ok(psrs);
    }

    /**
     * Get PSRs assigned under a specific Sales Officer.
     */
    @GetMapping("/by-so/{salesOfficerId}")
    public ResponseEntity<List<PreSalesOfficer>> getPsrsBySalesOfficer(@PathVariable Long salesOfficerId) {
        List<PreSalesOfficer> psrs = psrRepository.findBySalesOfficerId(salesOfficerId);
        enrichPsrs(psrs);
        return ResponseEntity.ok(psrs);
    }

    /**
     * Provision or create a new Pre-Sales Officer (PSR) by Superadmin.
     * Automatically assigns to designated Sales Officer and sets up sub-route.
     */
    @PostMapping
    public ResponseEntity<?> createPsr(@RequestBody Map<String, Object> req) {
        try {
            String name = req.get("name") != null ? req.get("name").toString().trim() : "";
            String phone = req.get("phone") != null ? req.get("phone").toString().trim() : "";
            String email = req.get("email") != null ? req.get("email").toString().trim() : "";
            if (name.isEmpty() || email.isEmpty()) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Name and email address are required."));
            }
            Integer existingEmailCount = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM pre_sales_officers WHERE LOWER(email) = LOWER(?)",
                    Integer.class, email
            );
            if (existingEmailCount != null && existingEmailCount > 0) {
                return ResponseEntity.badRequest().body(
                        ApiResponse.fail("A PSR account with email '" + email + "' already exists. Please use a different email address.")
                );
            }
            Long salesOfficerId = null;
            if (req.containsKey("sales_officer_id") && req.get("sales_officer_id") != null && !req.get("sales_officer_id").toString().trim().isEmpty()) {
                try {
                    salesOfficerId = Long.parseLong(req.get("sales_officer_id").toString().trim());
                } catch (Exception ignored) {}
            }
            String subRoute = (String) req.get("sub_route");
            if (subRoute == null || subRoute.trim().isEmpty()) {
                subRoute = "General Sub-Route";
            }
            String assignedArea = (String) req.get("assigned_area");
            String notes = (String) req.get("notes");
            String password = req.containsKey("password") && req.get("password") != null && !req.get("password").toString().isEmpty()
                    ? req.get("password").toString()
                    : "Psr123!";

            SalesOfficer so = salesOfficerId != null
                    ? salesOfficerRepository.findById(salesOfficerId).orElse(null)
                    : null;

            if (assignedArea == null || assignedArea.trim().isEmpty()) {
                assignedArea = (so != null && so.getAssignedArea() != null) ? so.getAssignedArea() : "Unassigned Territory";
            }

            String psrCode = req.containsKey("psr_code") && req.get("psr_code") != null && !req.get("psr_code").toString().trim().isEmpty()
                    ? req.get("psr_code").toString().trim().toUpperCase()
                    : incrementalIdService.getNextPsrCode();

            PreSalesOfficer psr = new PreSalesOfficer(psrCode, name, phone, email, salesOfficerId, subRoute, assignedArea);
            psr.setPasswordHash(password);
            psr.setNotes(notes);
            psr.setStatus("ACTIVE");

            // Allocate to specific Supplier if provided, else null
            Long supplierId = null;
            if (req.containsKey("supplier_id") && req.get("supplier_id") != null && !req.get("supplier_id").toString().trim().isEmpty()) {
                try {
                    supplierId = Long.parseLong(req.get("supplier_id").toString().trim());
                } catch (Exception ignored) {}
            }
            if (supplierId == null && so != null && so.getSupplierId() != null) {
                supplierId = so.getSupplierId();
            }
            psr.setSupplierId(supplierId);
            if (supplierId != null) {
                SupplierProfile sp = supplierProfileRepository.findById(supplierId).orElse(null);
                if (sp != null) {
                    psr.setSupplierName(sp.getBusinessName());
                } else {
                    psr.setSupplierName("Depot #" + supplierId);
                }
            } else {
                psr.setSupplierName(null);
            }

            psr.setCreatedAt(LocalDateTime.now());
            psr.setUpdatedAt(LocalDateTime.now());

            psrRepository.save(psr);
            enrichPsrs(List.of(psr));

            return ResponseEntity.status(HttpStatus.CREATED).body(psr);
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage() : "Unexpected error";
            if (msg.contains("ORA-00001") || msg.toLowerCase().contains("unique constraint")) {
                if (msg.toUpperCase().contains("EMAIL")) {
                    return ResponseEntity.badRequest().body(ApiResponse.fail("A PSR account with this email address already exists. Please use a different email."));
                }
                if (msg.toUpperCase().contains("PSR_CODE")) {
                    return ResponseEntity.badRequest().body(ApiResponse.fail("A PSR account with this PSR code already exists. Please try again."));
                }
                return ResponseEntity.badRequest().body(ApiResponse.fail("A PSR account with these details already exists."));
            }
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to create PSR: " + msg));
        }
    }

    /**
     * Dedicated Endpoint for Superadmin to Toggle / Set PSR Active/Inactive Status.
     */
    @PutMapping("/{id}/toggle-status")
    public ResponseEntity<?> togglePsrStatus(@PathVariable Long id, @RequestBody(required = false) Map<String, Object> req) {
        try {
            PreSalesOfficer psr = psrRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Pre-Sales Officer with ID " + id + " not found."));
            String targetStatus;
            if (req != null && req.containsKey("status") && req.get("status") != null && !req.get("status").toString().trim().isEmpty()) {
                targetStatus = req.get("status").toString().trim().toUpperCase();
            } else {
                targetStatus = "ACTIVE".equalsIgnoreCase(psr.getStatus()) ? "INACTIVE" : "ACTIVE";
            }
            psr.setStatus(targetStatus);
            psr.setUpdatedAt(LocalDateTime.now());
            psrRepository.save(psr);
            enrichPsrs(List.of(psr));
            return ResponseEntity.ok(Map.of("success", true, "status", targetStatus, "psr", psr));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to update status: " + e.getMessage()));
        }
    }

    /**
     * Update PSR profile or Reassign to another Sales Officer (Superadmin action).
     */
    @PutMapping("/{id}")
    public ResponseEntity<?> updatePsr(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        try {
            PreSalesOfficer psr = psrRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Pre-Sales Officer with ID " + id + " not found."));

            if (req.containsKey("name") && req.get("name") != null) psr.setName(req.get("name").toString());
            if (req.containsKey("phone") && req.get("phone") != null) psr.setPhone(req.get("phone").toString());
            if (req.containsKey("email") && req.get("email") != null) psr.setEmail(req.get("email").toString());
            if (req.containsKey("password") && req.get("password") != null && !req.get("password").toString().isEmpty()) {
                psr.setPasswordHash(req.get("password").toString());
            }
            if (req.containsKey("sales_officer_id") && req.get("sales_officer_id") != null) {
                Long newSoId = Long.parseLong(req.get("sales_officer_id").toString());
                psr.setSalesOfficerId(newSoId);
                salesOfficerRepository.findById(newSoId).ifPresent(so -> {
                    if (!req.containsKey("assigned_area") || req.get("assigned_area") == null) {
                        psr.setAssignedArea(so.getAssignedArea());
                    }
                });
            }
            if (req.containsKey("sub_route") && req.get("sub_route") != null) psr.setSubRoute(req.get("sub_route").toString());
            if (req.containsKey("assigned_area") && req.get("assigned_area") != null) psr.setAssignedArea(req.get("assigned_area").toString());
            if (req.containsKey("status") && req.get("status") != null) psr.setStatus(req.get("status").toString());
            if (req.containsKey("notes") && req.get("notes") != null) psr.setNotes(req.get("notes").toString());

            if (req.containsKey("supplier_id") && req.get("supplier_id") != null && !req.get("supplier_id").toString().trim().isEmpty()) {
                try {
                    Long newSupId = Long.parseLong(req.get("supplier_id").toString().trim());
                    psr.setSupplierId(newSupId);
                    supplierProfileRepository.findById(newSupId).ifPresent(sp -> psr.setSupplierName(sp.getBusinessName()));
                } catch (Exception ignored) {}
            }

            psr.setUpdatedAt(LocalDateTime.now());
            psrRepository.save(psr);

            enrichPsrs(List.of(psr));
            return ResponseEntity.ok(psr);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to update PSR: " + e.getMessage()));
        }
    }

    /**
     * Dedicated Endpoint for Superadmin to Assign / Reassign a PSR to a Sales Officer and/or Supplier.
     */
    @PutMapping("/{id}/assign-sales-officer")
    public ResponseEntity<?> assignSalesOfficer(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        try {
            PreSalesOfficer psr = psrRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Pre-Sales Officer with ID " + id + " not found."));

            String soName = "";
            if (req.containsKey("sales_officer_id") && req.get("sales_officer_id") != null && !req.get("sales_officer_id").toString().trim().isEmpty()) {
                Long newSoId = Long.parseLong(req.get("sales_officer_id").toString().trim());
                if (psr.getSalesOfficerId() != null && !psr.getSalesOfficerId().equals(newSoId)) {
                    return ResponseEntity.badRequest().body(ApiResponse.fail(
                            "Hierarchy Chain Lock: PSR " + psr.getName() + " (" + (psr.getPsrCode() != null ? psr.getPsrCode() : "PSR-" + psr.getId())
                            + ") is already fixed under another Sales Officer and cannot be reassigned."
                    ));
                }
                SalesOfficer so = salesOfficerRepository.findById(newSoId)
                        .orElseThrow(() -> new RuntimeException("Sales Officer with ID " + newSoId + " not found."));
                psr.setSalesOfficerId(newSoId);
                psr.setAssignedArea(so.getAssignedArea());
                soName = so.getName();
            }

            if (req.containsKey("supplier_id") && req.get("supplier_id") != null && !req.get("supplier_id").toString().trim().isEmpty()) {
                Long newSupId = Long.parseLong(req.get("supplier_id").toString().trim());
                SupplierProfile sp = supplierProfileRepository.findById(newSupId).orElse(null);
                if (sp != null) {
                    psr.setSupplierId(newSupId);
                    psr.setSupplierName(sp.getBusinessName());
                }
            }

            psr.setUpdatedAt(LocalDateTime.now());
            psrRepository.save(psr);

            enrichPsrs(List.of(psr));
            return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "PSR " + psr.getName() + " successfully allocated to SO " + (soName.isEmpty() ? psr.getSalesOfficerName() : soName) + " and Supplier " + psr.getSupplierName() + "!",
                "psr", psr
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to assign Sales Officer: " + e.getMessage()));
        }
    }

    /**
     * Dedicated Endpoint for Sales Officer or Superadmin to Allot/Switch the PSR's Supplier.
     */
    @PutMapping("/{id}/allocate-supplier")
    public ResponseEntity<?> allocateSupplier(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        try {
            PreSalesOfficer psr = psrRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Pre-Sales Officer with ID " + id + " not found."));

            if (!req.containsKey("supplier_id") || req.get("supplier_id") == null || req.get("supplier_id").toString().trim().isEmpty()) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Supplier ID is required."));
            }
            Long supplierId = Long.parseLong(req.get("supplier_id").toString().trim());
            SupplierProfile sp = supplierProfileRepository.findById(supplierId)
                    .orElseThrow(() -> new RuntimeException("Supplier with ID " + supplierId + " not found."));

            psr.setSupplierId(supplierId);
            psr.setSupplierName(sp.getBusinessName());
            psr.setUpdatedAt(LocalDateTime.now());
            psrRepository.save(psr);

            enrichPsrs(List.of(psr));
            return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "PSR " + psr.getName() + " successfully allocated to Supplier: " + sp.getBusinessName() + "!",
                "psr", psr
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to allocate supplier: " + e.getMessage()));
        }
    }

    /**
     * Deactivate / Delete PSR.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deletePsr(@PathVariable Long id) {
        try {
            PreSalesOfficer psr = psrRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Pre-Sales Officer with ID " + id + " not found."));
            psr.setStatus("INACTIVE");
            psr.setUpdatedAt(LocalDateTime.now());
            psrRepository.save(psr);
            return ResponseEntity.ok(Map.of("success", true, "message", "PSR " + psr.getName() + " has been deactivated."));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to delete PSR: " + e.getMessage()));
        }
    }

    /**
     * Comprehensive Dashboard endpoint for a Pre-Sales Officer.
     */
    @GetMapping("/dashboard")
    public ResponseEntity<?> getDashboard(
            @RequestParam(required = false) Long psrId,
            @RequestParam(required = false) String psrCode,
            @RequestParam(required = false) String email) {

        Optional<PreSalesOfficer> psrOpt = Optional.empty();
        if (psrId != null) {
            psrOpt = psrRepository.findById(psrId);
        } else if (email != null && !email.trim().isEmpty()) {
            psrOpt = psrRepository.findByEmailIgnoreCase(email.trim());
        } else if (psrCode != null && !psrCode.trim().isEmpty()) {
            psrOpt = psrRepository.findByPsrCode(psrCode.trim());
        }

        if (psrOpt.isEmpty()) {
            List<PreSalesOfficer> all = psrRepository.findAll();
            if (!all.isEmpty()) psrOpt = Optional.of(all.get(0));
        }

        if (psrOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("No Pre-Sales Officer found."));
        }

        PreSalesOfficer psr = psrOpt.get();
        enrichPsrs(List.of(psr));

        // Get Sales Officer
        SalesOfficer so = salesOfficerRepository.findById(psr.getSalesOfficerId()).orElse(null);

        // Fetch outlets on this sub-route or assigned to this PSR
        List<Map<String, Object>> routeOutlets = getOutletsForPsr(psr);

        // Fetch all products
        List<Product> products = productRepository.findAll();

        // Fetch PSR Orders
        List<Map<String, Object>> orders = jdbcTemplate.queryForList(
                "SELECT id, order_code, psr_id, psr_name, sales_officer_id, outlet_id, outlet_name, sub_route, " +
                "product_id, product_name, quantity, unit_price, total_amount, urgency, status, outlet_remarks, psr_notes, created_at, updated_at " +
                "FROM psr_orders WHERE psr_id = ? ORDER BY id DESC LIMIT 50",
                psr.getId()
        );

        // Fetch PSR Refund Requests
        List<Map<String, Object>> refunds = jdbcTemplate.queryForList(
                "SELECT id, refund_code, psr_id, psr_name, sales_officer_id, outlet_id, outlet_name, sub_route, " +
                "product_id, product_name, quantity, unit_price, refund_amount, reason, status, outlet_remarks, psr_notes, so_remarks, created_at, updated_at " +
                "FROM psr_refund_requests WHERE psr_id = ? ORDER BY id DESC LIMIT 50",
                psr.getId()
        );

        // Fetch visit logs
        List<Map<String, Object>> visits = jdbcTemplate.queryForList(
                "SELECT id, psr_id, sales_officer_id, outlet_id, outlet_name, visit_type, notes, created_at " +
                "FROM psr_visit_logs WHERE psr_id = ? ORDER BY id DESC LIMIT 30",
                psr.getId()
        );

        // Calculate Route Stats
        int totalOutlets = routeOutlets.size();
        int activeOrdersCount = 0;
        BigDecimal todayOrdersValue = BigDecimal.ZERO;
        int pendingRefundsCount = 0;
        int settledRefundsCount = 0;

        for (Map<String, Object> ord : orders) {
            Object stObj = ord.get("status") != null ? ord.get("status") : ord.get("STATUS");
            String st = stObj != null ? stObj.toString() : "";
            if ("SUBMITTED_TO_SO".equals(st) || "APPROVED_BY_SO".equals(st) || "DRAFT".equals(st)) {
                activeOrdersCount++;
            }
            Object totObj = ord.get("total_amount") != null ? ord.get("total_amount") : ord.get("TOTAL_AMOUNT");
            if (totObj != null) {
                try {
                    todayOrdersValue = todayOrdersValue.add(new BigDecimal(totObj.toString()));
                } catch (Exception ignored) {}
            }
        }

        for (Map<String, Object> ref : refunds) {
            Object stObj = ref.get("status") != null ? ref.get("status") : ref.get("STATUS");
            String st = stObj != null ? stObj.toString() : "";
            if ("SUBMITTED_TO_SO".equals(st) || "PENDING".equals(st)) {
                pendingRefundsCount++;
            } else if ("SETTLED".equals(st) || "APPROVED_BY_SO".equals(st)) {
                settledRefundsCount++;
            }
        }

        Map<String, Object> stats = new HashMap<>();
        stats.put("total_outlets", totalOutlets);
        stats.put("total_orders", orders.size());
        stats.put("active_orders_count", activeOrdersCount);
        stats.put("today_orders_value", todayOrdersValue);
        stats.put("pending_refunds_count", pendingRefundsCount);
        stats.put("settled_refunds_count", settledRefundsCount);

        Map<String, Object> res = new HashMap<>();
        res.put("psr", psr);
        res.put("sales_officer", so);
        res.put("sub_route", psr.getSubRoute());
        res.put("assigned_area", psr.getAssignedArea());
        res.put("outlets", routeOutlets);
        res.put("products", products);
        res.put("orders", orders);
        res.put("refunds", refunds);
        res.put("visits", visits);
        res.put("stats", stats);

        return ResponseEntity.ok(res);
    }

    /**
     * PSR Takes an Outlet Product Order and queues / submits it to the Sales Officer.
     */
    @PostMapping("/orders")
    public ResponseEntity<?> createOutletOrder(@RequestBody Map<String, Object> req) {
        try {
            Long psrId = Long.parseLong(req.get("psr_id").toString());
            PreSalesOfficer psr = psrRepository.findById(psrId)
                    .orElseThrow(() -> new RuntimeException("Pre-Sales Officer with ID " + psrId + " not found."));

            Long outletId = Long.parseLong(req.get("outlet_id").toString());
            Outlet outlet = outletRepository.findById(outletId)
                    .orElseThrow(() -> new RuntimeException("Outlet with ID " + outletId + " not found."));

            @SuppressWarnings("unchecked")
            List<Map<String, Object>> rawItems = (req.get("items") instanceof List)
                    ? (List<Map<String, Object>>) req.get("items")
                    : null;

            List<Map<String, Object>> orderItemsInput = new ArrayList<>();
            if (rawItems != null && !rawItems.isEmpty()) {
                orderItemsInput.addAll(rawItems);
            } else {
                Map<String, Object> single = new HashMap<>();
                single.put("product_id", req.get("product_id"));
                single.put("quantity", req.get("quantity"));
                if (req.containsKey("unit_price")) single.put("unit_price", req.get("unit_price"));
                if (req.containsKey("free_product_id")) single.put("free_product_id", req.get("free_product_id"));
                if (req.containsKey("free_quantity")) single.put("free_quantity", req.get("free_quantity"));
                orderItemsInput.add(single);
            }

            String urgency = req.getOrDefault("urgency", "NORMAL").toString();
            String baseOutletRemarks = (String) req.get("outlet_remarks");
            String psrNotes = (String) req.get("psr_notes");
            String status = req.getOrDefault("status", "SUBMITTED_TO_SO").toString();

            String baseOrderCode = "PSR-ORD-" + (1000 + (int)(Math.random() * 9000));
            String outletName = ((outlet.getFranchiseName() != null ? outlet.getFranchiseName() : "") + " " +
                                (outlet.getBranchName() != null ? outlet.getBranchName() : "")).trim();

            Long psrSupplierId = psr.getSupplierId();
            String psrSupplierName = psr.getSupplierName();
            SupplierProfile supplierProfile = null;
            if (psrSupplierId == null) {
                SalesOfficer so = salesOfficerRepository.findById(psr.getSalesOfficerId()).orElse(null);
                if (so != null && so.getSupplierId() != null) {
                    psrSupplierId = so.getSupplierId();
                    supplierProfile = supplierProfileRepository.findById(psrSupplierId).orElse(null);
                    if (supplierProfile != null) psrSupplierName = supplierProfile.getBusinessName();
                }
            } else {
                supplierProfile = supplierProfileRepository.findById(psrSupplierId).orElse(null);
                if (supplierProfile != null && (psrSupplierName == null || psrSupplierName.isEmpty())) {
                    psrSupplierName = supplierProfile.getBusinessName();
                }
            }
            if (psrSupplierId == null) psrSupplierId = 1L;
            if (psrSupplierName == null) psrSupplierName = "Dhaka Metropolitan & Central Beverage Logistics Hub";

            Long stashDistrictId = (supplierProfile != null && supplierProfile.getPrimaryDistrictId() != null)
                    ? supplierProfile.getPrimaryDistrictId()
                    : (outlet.getDistrictId() != null ? outlet.getDistrictId() : 1L);

            // Pre-validate all items & aggregate free stock demands per free_product_id before mutating DB
            class PreparedOrderLine {
                Product product;
                String productName;
                int quantity;
                BigDecimal unitPrice;
                BigDecimal totalAmount;
                Long freeProductId;
                String freeProductName;
                int freeQuantity;
            }
            List<PreparedOrderLine> preparedLines = new ArrayList<>();
            Map<Long, Integer> totalFreeNeededByProduct = new HashMap<>();

            for (Map<String, Object> itemMap : orderItemsInput) {
                if (itemMap.get("product_id") == null || itemMap.get("quantity") == null) {
                    return ResponseEntity.badRequest().body(ApiResponse.fail("Each order item must specify product_id and quantity."));
                }
                Long productId = Long.parseLong(itemMap.get("product_id").toString());
                Product product = productRepository.findById(productId)
                        .orElseThrow(() -> new RuntimeException("Product with ID " + productId + " not found."));

                int qty = Integer.parseInt(itemMap.get("quantity").toString());
                if (qty <= 0) {
                    return ResponseEntity.badRequest().body(ApiResponse.fail("Order quantity must be at least 1."));
                }

                BigDecimal unitPrice = product.getOutletPrice() != null ? product.getOutletPrice() : product.getBasePrice();
                if (itemMap.containsKey("unit_price") && itemMap.get("unit_price") != null && !itemMap.get("unit_price").toString().trim().isEmpty()) {
                    try {
                        unitPrice = new BigDecimal(itemMap.get("unit_price").toString());
                    } catch (Exception ignored) {}
                }

                PreparedOrderLine line = new PreparedOrderLine();
                line.product = product;
                line.productName = (product.getBrand() + " " + (product.getFlavorVariant() != null ? product.getFlavorVariant() : "")).trim();
                line.quantity = qty;
                line.unitPrice = unitPrice;
                line.totalAmount = unitPrice.multiply(BigDecimal.valueOf(qty));

                if (itemMap.get("free_product_id") != null && !itemMap.get("free_product_id").toString().trim().isEmpty()
                        && itemMap.get("free_quantity") != null) {
                    try {
                        Long fPid = Long.parseLong(itemMap.get("free_product_id").toString());
                        int fQty = Integer.parseInt(itemMap.get("free_quantity").toString());
                        if (fPid > 0 && fQty > 0) {
                            Product freeProd = productRepository.findById(fPid)
                                    .orElseThrow(() -> new RuntimeException("Free offer product with ID " + fPid + " not found."));
                            line.freeProductId = fPid;
                            line.freeProductName = (freeProd.getBrand() + " " + (freeProd.getFlavorVariant() != null ? freeProd.getFlavorVariant() : "")).trim();
                            line.freeQuantity = fQty;
                            totalFreeNeededByProduct.put(fPid, totalFreeNeededByProduct.getOrDefault(fPid, 0) + fQty);
                        }
                    } catch (NumberFormatException ignored) {}
                }
                preparedLines.add(line);
            }

            // Validate total free stock needed (in bottles) from supplier's main depot stash (district_inventory)
            // Actual bottle deduction happens upon delivery confirmation in DeliveryController (no premature case deduction here)
            for (Map.Entry<Long, Integer> entry : totalFreeNeededByProduct.entrySet()) {
                Long fPid = entry.getKey();
                int neededBottles = entry.getValue();
                Product fp = productRepository.findById(fPid).orElse(null);
                int bpc = (fp != null && fp.getBottlesPerCase() != null && fp.getBottlesPerCase() > 0) ? fp.getBottlesPerCase() : 24;
                DistrictInventory supStash = districtInventoryRepository
                        .findByDistrictIdAndProductId(stashDistrictId, fPid)
                        .orElse(null);
                int curCases = (supStash != null && supStash.getCurrentStock() != null) ? supStash.getCurrentStock() : 0;
                int curLoose = (supStash != null && supStash.getLooseBottles() != null) ? supStash.getLooseBottles() : 0;
                long availableBottles = (long) curCases * bpc + curLoose;
                if (availableBottles < neededBottles) {
                    String fpName = fp != null ? (fp.getBrand() + " " + (fp.getFlavorVariant() != null ? fp.getFlavorVariant() : "")).trim() : ("Product #" + fPid);
                    return ResponseEntity.badRequest().body(ApiResponse.fail(
                            "Insufficient supplier main product stash for free offer: " + fpName +
                            " (Available: " + availableBottles + " bottles, Requested free: " + neededBottles + " bottles)."
                    ));
                }
            }

            boolean isMulti = preparedLines.size() > 1;
            int grandTotalQty = 0;
            int grandTotalFree = 0;
            BigDecimal grandTotalAmount = BigDecimal.ZERO;

            for (int i = 0; i < preparedLines.size(); i++) {
                PreparedOrderLine line = preparedLines.get(i);
                String itemOrderCode = isMulti ? (baseOrderCode + "-" + (i + 1)) : baseOrderCode;
                String itemRemarks = baseOutletRemarks;

                if (line.freeProductId != null && line.freeQuantity > 0) {
                    jdbcTemplate.update(
                        "INSERT INTO psr_free_stock_claims (order_code, psr_id, psr_name, sales_officer_id, outlet_id, outlet_name, " +
                        "supplier_id, supplier_name, district_id, purchased_product_id, purchased_product_name, purchased_quantity, " +
                        "free_product_id, free_product_name, free_quantity, status, created_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_COMPENSATION', CURRENT_TIMESTAMP)",
                        itemOrderCode, psr.getId(), psr.getName(), psr.getSalesOfficerId(), outlet.getOutletId(), outletName,
                        psrSupplierId, psrSupplierName, stashDistrictId, line.product.getProductId(), line.productName, line.quantity,
                        line.freeProductId, line.freeProductName, line.freeQuantity
                    );

                    String freeTag = "[Free Offer: +" + line.freeQuantity + " bottles " + line.freeProductName + " from supplier stash]";
                    itemRemarks = (itemRemarks != null && !itemRemarks.trim().isEmpty())
                            ? (itemRemarks + " | " + freeTag)
                            : freeTag;
                    grandTotalFree += line.freeQuantity;
                }

                jdbcTemplate.update(
                        "INSERT INTO psr_orders (order_code, psr_id, psr_name, sales_officer_id, outlet_id, outlet_name, sub_route, " +
                        "product_id, product_name, quantity, unit_price, total_amount, urgency, status, outlet_remarks, psr_notes, supplier_id, supplier_name, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())",
                        itemOrderCode, psr.getId(), psr.getName(), psr.getSalesOfficerId(), outlet.getOutletId(),
                        outletName, psr.getSubRoute(), line.product.getProductId(), line.productName,
                        line.quantity, line.unitPrice, line.totalAmount, urgency, status, itemRemarks, psrNotes,
                        psrSupplierId, psrSupplierName
                );

                // Send order directly to the PSR's assigned Supplier via outlet_requisitions
                try {
                    Integer existingReqCount = jdbcTemplate.queryForObject(
                            "SELECT COUNT(*) FROM outlet_requisitions WHERE requisition_code = ?",
                            Integer.class, itemOrderCode
                    );
                    if (existingReqCount == null || existingReqCount == 0) {
                        String directNote = "Direct PSR Order from " + outletName + " via PSR " + psr.getName() +
                                " (" + (psr.getPsrCode() != null ? psr.getPsrCode() : "PSR-" + psr.getId()) + ")";
                        jdbcTemplate.update(
                                "INSERT INTO outlet_requisitions (requisition_code, outlet_id, product_id, product_name, quantity, unit_price, total_amount, urgency, status, sales_officer_id, supplier_id, free_product_id, free_product_name, free_quantity, outlet_remarks, admin_supplier_notes, created_date, updated_date) " +
                                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())",
                                itemOrderCode, outlet.getOutletId(), line.product.getProductId(), line.productName,
                                line.quantity, line.unitPrice, line.totalAmount, urgency, psr.getSalesOfficerId(),
                                psrSupplierId, line.freeProductId, line.freeProductName, line.freeQuantity,
                                itemRemarks != null ? itemRemarks : directNote, directNote
                        );
                    }
                } catch (Exception ignored) {}

                grandTotalQty += line.quantity;
                grandTotalAmount = grandTotalAmount.add(line.totalAmount);
            }

            // Send notification to Supplier
            try {
                AppNotification supNotif = new AppNotification();
                supNotif.setRecipientRole("SUPPLIER");
                supNotif.setRecipientUserId(psrSupplierId);
                supNotif.setReferenceId(outlet.getOutletId());
                supNotif.setTitle("New Outlet Order via PSR " + psr.getName());
                supNotif.setMessage(outletName + " ordered " + grandTotalQty + " cases across " + preparedLines.size() +
                        " product(s)" + (grandTotalFree > 0 ? (" (+" + grandTotalFree + " free cases)") : "") +
                        " (৳" + grandTotalAmount + ") directly via PSR " + psr.getName() + ".");
                supNotif.setType("OUTLET_REQUISITION_CREATED");
                supNotif.setReferenceCode(baseOrderCode);
                notificationRepository.save(supNotif);
            } catch (Exception ignored) {}

            // Log visit
            try {
                jdbcTemplate.update(
                        "INSERT INTO psr_visit_logs (psr_id, sales_officer_id, outlet_id, outlet_name, visit_type, notes, created_at) " +
                        "VALUES (?, ?, ?, ?, 'ORDER_COLLECTION', ?, NOW())",
                        psr.getId(), psr.getSalesOfficerId(), outlet.getOutletId(), outletName,
                        "Collected order " + baseOrderCode + " (" + grandTotalQty + " cases across " + preparedLines.size() + " product(s))"
                );
            } catch (Exception ignored) {}

            Map<String, Object> resp = new HashMap<>();
            resp.put("success", true);
            resp.put("order_code", baseOrderCode);
            resp.put("items_count", preparedLines.size());
            resp.put("total_quantity", grandTotalQty);
            resp.put("total_free_cases", grandTotalFree);
            resp.put("message", "Order " + baseOrderCode + " (" + preparedLines.size() + " product(s)) collected and submitted!");
            resp.put("total_amount", grandTotalAmount);

            return ResponseEntity.ok(resp);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to place PSR order: " + e.getMessage()));
        }
    }

    /**
     * Submit batch orders to Sales Officer.
     */
    @PostMapping("/orders/submit-batch")
    public ResponseEntity<?> submitBatchOrders(@RequestBody Map<String, Object> req) {
        try {
            Long psrId = Long.parseLong(req.get("psr_id").toString());
            PreSalesOfficer psr = psrRepository.findById(psrId)
                    .orElseThrow(() -> new RuntimeException("Pre-Sales Officer not found."));

            int updated = jdbcTemplate.update(
                    "UPDATE psr_orders SET status = 'SUBMITTED_TO_SO', updated_at = NOW() WHERE psr_id = ? AND status IN ('DRAFT', 'SUBMITTED_TO_PSR')",
                    psrId
            );

            // Notify Sales Officer
            try {
                SalesOfficer so = salesOfficerRepository.findById(psr.getSalesOfficerId()).orElse(null);
                Long soUserId = (so != null && so.getUserId() != null) ? so.getUserId() : 100L + psr.getSalesOfficerId();

                AppNotification notif = new AppNotification();
                notif.setRecipientRole("SALES_OFFICER");
                notif.setRecipientUserId(soUserId);
                notif.setReferenceId(psr.getSalesOfficerId());
                notif.setTitle("Stock Permission Requested for Batch Orders by PSR " + psr.getName());
                notif.setMessage("PSR " + psr.getName() + " submitted " + updated + " store orders from route " + psr.getSubRoute() + " requesting your SO permission and review.");
                notif.setType("NEW_PSR_ORDER");
                notificationRepository.save(notif);
            } catch (Exception ignored) {}

            return ResponseEntity.ok(Map.of("success", true, "submitted_count", updated));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to submit batch: " + e.getMessage()));
        }
    }

    /**
     * PSR forwards or requests an individual order to the Sales Officer.
     * The Sales Officer receives an instant notification from the PSR.
     */
    @PostMapping("/orders/{id}/submit-to-so")
    public ResponseEntity<?> submitOrderToSalesOfficer(@PathVariable Long id, @RequestBody(required = false) Map<String, Object> req) {
        try {
            List<Map<String, Object>> ordList = jdbcTemplate.queryForList("SELECT * FROM psr_orders WHERE id = ?", id);
            if (ordList.isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Order not found."));
            }
            Map<String, Object> ord = ordList.get(0);
            Long psrId = Long.parseLong(ord.get("psr_id").toString());
            PreSalesOfficer psr = psrRepository.findById(psrId).orElse(null);
            String psrName = psr != null ? psr.getName() : (ord.get("psr_name") != null ? ord.get("psr_name").toString() : "Pre-Sales Officer");
            String orderCode = (String) ord.get("order_code");
            String outletName = (String) ord.get("outlet_name");
            String productName = (String) ord.get("product_name");
            int quantity = Integer.parseInt(ord.get("quantity").toString());
            Object totalAmount = ord.get("total_amount");

            Long psrSupplierId = (psr != null && psr.getSupplierId() != null) ? psr.getSupplierId() : null;
            String psrSupplierName = (psr != null && psr.getSupplierName() != null) ? psr.getSupplierName() : null;
            if (psrSupplierId == null && ord.get("supplier_id") != null) {
                try { psrSupplierId = Long.parseLong(ord.get("supplier_id").toString()); } catch (Exception ignored) {}
            }
            if (psrSupplierId == null) psrSupplierId = 1L;
            if (psrSupplierName == null) psrSupplierName = "Dhaka Metropolitan & Central Beverage Logistics Hub";

            jdbcTemplate.update(
                    "UPDATE psr_orders SET status = 'SUBMITTED_TO_SO', supplier_id = COALESCE(supplier_id, ?), supplier_name = COALESCE(supplier_name, ?), updated_at = NOW() WHERE id = ?",
                    psrSupplierId, psrSupplierName, id
            );

            // Keep outlet_requisitions in sync and ensure direct delivery to Supplier
            try {
                Long targetSoId = ord.get("sales_officer_id") != null ? Long.parseLong(ord.get("sales_officer_id").toString()) : (psr != null ? psr.getSalesOfficerId() : null);
                int updatedReq = jdbcTemplate.update(
                    "UPDATE outlet_requisitions SET status = 'PENDING', sales_officer_id = COALESCE(sales_officer_id, ?), supplier_id = COALESCE(supplier_id, ?), updated_date = NOW() WHERE requisition_code = ?",
                    targetSoId, psrSupplierId, orderCode
                );
                if (updatedReq == 0) {
                    Long outId = ord.get("outlet_id") != null ? Long.parseLong(ord.get("outlet_id").toString()) : null;
                    Long prodId = ord.get("product_id") != null ? Long.parseLong(ord.get("product_id").toString()) : null;
                    BigDecimal uPrice = ord.get("unit_price") != null ? new BigDecimal(ord.get("unit_price").toString()) : BigDecimal.ZERO;
                    BigDecimal tAmt = totalAmount != null ? new BigDecimal(totalAmount.toString()) : uPrice.multiply(BigDecimal.valueOf(quantity));
                    String urg = ord.get("urgency") != null ? ord.get("urgency").toString() : "NORMAL";
                    String rem = ord.get("outlet_remarks") != null ? ord.get("outlet_remarks").toString() : ("Direct PSR Order via " + psrName);
                    if (outId != null && prodId != null) {
                        jdbcTemplate.update(
                            "INSERT INTO outlet_requisitions (requisition_code, outlet_id, product_id, product_name, quantity, unit_price, total_amount, urgency, status, sales_officer_id, supplier_id, outlet_remarks, admin_supplier_notes, created_date, updated_date) " +
                            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, NOW(), NOW())",
                            orderCode, outId, prodId, productName, quantity, uPrice, tAmt, urg,
                            targetSoId, psrSupplierId, rem, "Direct PSR Order via " + psrName
                        );
                    }
                }
            } catch (Exception ignored) {}

            boolean suppressNotification = req != null && Boolean.TRUE.equals(req.get("suppress_notification"));
            String notifCode = (req != null && req.get("batch_order_code") != null) ? req.get("batch_order_code").toString() : orderCode;
            int notifQty = (req != null && req.get("batch_total_quantity") != null)
                    ? Integer.parseInt(req.get("batch_total_quantity").toString())
                    : quantity;
            String notifProduct = (req != null && req.get("batch_product_summary") != null)
                    ? req.get("batch_product_summary").toString()
                    : productName;
            Object notifAmount = (req != null && req.get("batch_total_amount") != null)
                    ? req.get("batch_total_amount")
                    : totalAmount;

            // Notify Sales Officer
            Long soId = ord.get("sales_officer_id") != null ? Long.parseLong(ord.get("sales_officer_id").toString()) : (psr != null ? psr.getSalesOfficerId() : null);
            if (!suppressNotification && soId != null) {
                SalesOfficer so = salesOfficerRepository.findById(soId).orElse(null);
                Long soUserId = (so != null && so.getUserId() != null) ? so.getUserId() : 100L + soId;

                AppNotification notif = new AppNotification();
                notif.setRecipientRole("SALES_OFFICER");
                notif.setRecipientUserId(soUserId);
                notif.setReferenceId(soId);
                notif.setTitle("Stock Permission Requested by PSR " + psrName);
                notif.setMessage("PSR " + psrName + " requested SO permission & stock approval for " + notifQty + " cases of " +
                        notifProduct + " (৳" + notifAmount + ") for " + outletName + ".");
                notif.setType("NEW_PSR_ORDER");
                notif.setReferenceCode(notifCode);
                notificationRepository.save(notif);
            }

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Order " + orderCode + " submitted to Sales Officer for approval!",
                    "status", "SUBMITTED_TO_SO"
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to submit order to Sales Officer: " + e.getMessage()));
        }
    }

    /**
     * Update PSR Order Status (e.g. Sales Officer approves/accepts or modifies order).
     * The PSR receives a notification when the Sales Officer accepts the request.
     */
    @PutMapping("/orders/{id}/status")
    public ResponseEntity<?> updateOrderStatus(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        try {
            String status = (String) req.get("status");
            String notes = (String) req.get("psr_notes");

            List<Map<String, Object>> ordList = jdbcTemplate.queryForList("SELECT * FROM psr_orders WHERE id = ?", id);
            if (ordList.isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Order not found."));
            }
            Map<String, Object> ord = ordList.get(0);

            // 1. Update order status
            jdbcTemplate.update(
                    "UPDATE psr_orders SET status = ?, updated_at = NOW() WHERE id = ?",
                    status, id
            );

            // 2. If Sales Officer accepts/approves order, or requests from supplier
            if ("REQUESTED_FROM_SUPPLIER".equalsIgnoreCase(status) || "APPROVED_BY_SO".equalsIgnoreCase(status) || "ACCEPTED".equalsIgnoreCase(status)) {
                try {
                    Long outletId = Long.parseLong(ord.get("outlet_id").toString());
                    Long productId = Long.parseLong(ord.get("product_id").toString());
                    int quantity = Integer.parseInt(ord.get("quantity").toString());
                    Long soId = ord.get("sales_officer_id") != null ? Long.parseLong(ord.get("sales_officer_id").toString()) : 1L;
                    Long psrId = ord.get("psr_id") != null ? Long.parseLong(ord.get("psr_id").toString()) : null;
                    String orderCode = (String) ord.get("order_code");
                    String psrName = ord.get("psr_name") != null ? ord.get("psr_name").toString() : "PSR";
                    String outletName = (String) ord.get("outlet_name");
                    String productName = (String) ord.get("product_name");
                    String urgency = ord.get("urgency") != null ? ord.get("urgency").toString() : "HIGH";

                    Product prod = productRepository.findById(productId).orElse(null);
                    BigDecimal unitPrice = ord.get("unit_price") != null ? new BigDecimal(ord.get("unit_price").toString()) : (prod != null && prod.getOutletPrice() != null ? prod.getOutletPrice() : BigDecimal.valueOf(42.50));
                    BigDecimal totalAmount = ord.get("total_amount") != null ? new BigDecimal(ord.get("total_amount").toString()) : unitPrice.multiply(BigDecimal.valueOf(quantity));

                    SalesOfficer so = salesOfficerRepository.findById(soId).orElse(null);
                    String soName = so != null ? so.getName() : "Sales Officer";

                    PreSalesOfficer psr = (psrId != null) ? psrRepository.findById(psrId).orElse(null) : null;
                    Long targetSupplierId = null;
                    if (psr != null && psr.getSupplierId() != null && psr.getSupplierId() > 0) {
                        targetSupplierId = psr.getSupplierId();
                    } else if (ord.get("supplier_id") != null) {
                        try { targetSupplierId = Long.parseLong(ord.get("supplier_id").toString()); } catch (Exception ignored) {}
                    } else if (so != null && so.getSupplierId() != null) {
                        targetSupplierId = so.getSupplierId();
                    }
                    if (targetSupplierId == null) targetSupplierId = 1L;

                    SupplierProfile sp = supplierProfileRepository.findById(targetSupplierId).orElse(null);
                    String targetSupplierName = sp != null ? sp.getBusinessName() : (psr != null && psr.getSupplierName() != null ? psr.getSupplierName() : "Supplier");
                    Long supplierUserId = (sp != null && sp.getUserId() != null) ? sp.getUserId() : 4L;

                    // Ensure psr_orders has the supplier bound
                    jdbcTemplate.update(
                            "UPDATE psr_orders SET supplier_id = ?, supplier_name = ? WHERE id = ? AND (supplier_id IS NULL OR supplier_id <= 0)",
                            targetSupplierId, targetSupplierName, id
                    );

                    // Ensure outlet_requisitions entry exists for Supplier fulfillment
                    List<Map<String, Object>> existingReqs = jdbcTemplate.queryForList(
                            "SELECT id FROM outlet_requisitions WHERE requisition_code = ?", orderCode
                    );
                    String remarks = "Requested by SO " + soName + ": " + quantity + " cases of " + productName + " needed in " + outletName + " (via PSR " + psrName + " from Supplier " + targetSupplierName + ")";
                    String reqNotes = "SO Stock Request for Outlet fulfillment from SO purchased stock (Supplier: " + targetSupplierName + ")";

                    if (existingReqs.isEmpty()) {
                        jdbcTemplate.update(
                                "INSERT INTO outlet_requisitions (requisition_code, outlet_id, product_id, product_name, quantity, unit_price, total_amount, urgency, status, sales_officer_id, supplier_id, outlet_remarks, admin_supplier_notes, created_date, updated_date) " +
                                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, NOW(), NOW())",
                                orderCode, outletId, productId, productName, quantity, unitPrice, totalAmount, urgency, soId, targetSupplierId, remarks, reqNotes
                        );
                    } else {
                        Long reqId = ((Number) existingReqs.get(0).get("id")).longValue();
                        jdbcTemplate.update(
                                "UPDATE outlet_requisitions SET quantity = ?, unit_price = ?, total_amount = ?, urgency = ?, status = 'PENDING', sales_officer_id = ?, supplier_id = ?, outlet_remarks = ?, admin_supplier_notes = ?, updated_date = NOW() WHERE id = ?",
                                quantity, unitPrice, totalAmount, urgency, soId, targetSupplierId, remarks, reqNotes, reqId
                        );
                    }

                    // Notify Supplier that SO has requested stock for this outlet
                    AppNotification suppNotif = new AppNotification();
                    suppNotif.setRecipientRole("SUPPLIER");
                    suppNotif.setRecipientUserId(supplierUserId);
                    suppNotif.setReferenceId(soId);
                    suppNotif.setTitle("Stock Needed: " + quantity + " cases in " + outletName);
                    suppNotif.setMessage("Sales Officer " + soName + " notified that " + quantity + " cases of " + productName +
                            " is needed in " + outletName + " (PSR: " + psrName + "). Please dispatch stocks to outlet from SO purchased stock.");
                    suppNotif.setType("SO_STOCK_REQUEST_FOR_OUTLET");
                    suppNotif.setReferenceCode(orderCode);
                    notificationRepository.save(suppNotif);
                } catch (Exception ex) {
                    System.err.println("[updateOrderStatus] Failed to notify supplier: " + ex.getMessage());
                }
            }

            // Notify PSR when Sales Officer accepts/approves
            try {
                Long psrId = Long.parseLong(ord.get("psr_id").toString());
                psrRepository.findById(psrId).ifPresent(p -> {
                    SalesOfficer so = null;
                    if (ord.get("sales_officer_id") != null) {
                        so = salesOfficerRepository.findById(Long.parseLong(ord.get("sales_officer_id").toString())).orElse(null);
                    }
                    String soName = so != null ? so.getName() : "Sales Officer";

                    String title;
                    String message;
                    String notifType;

                    if ("APPROVED_BY_SO".equalsIgnoreCase(status) || "ACCEPTED".equalsIgnoreCase(status)) {
                        title = "Order " + ord.get("order_code") + " Accepted by Sales Officer";
                        message = "Sales Officer " + soName + " accepted and approved your stock order for " +
                                ord.get("outlet_name") + " (" + ord.get("quantity") + " cases of " + ord.get("product_name") + ").";
                        notifType = "SO_ORDER_APPROVED";
                    } else if ("REJECTED".equalsIgnoreCase(status)) {
                        title = "Order " + ord.get("order_code") + " Declined by Sales Officer";
                        message = "Sales Officer " + soName + " declined your order for " + ord.get("outlet_name") + ".";
                        notifType = "SO_ORDER_REJECTED";
                    } else {
                        title = "Order " + ord.get("order_code") + " Updated: " + status;
                        message = "Sales Officer " + soName + " updated order for " + ord.get("outlet_name") + " to " + status + ".";
                        notifType = "PSR_ORDER_STATUS_UPDATE";
                    }

                    AppNotification notif = new AppNotification();
                    notif.setRecipientRole("PSR");
                    notif.setRecipientUserId(p.getUserId() != null ? p.getUserId() : 200L + p.getId());
                    notif.setReferenceId(p.getId());
                    notif.setTitle(title);
                    notif.setMessage(message);
                    notif.setType(notifType);
                    notif.setReferenceCode((String) ord.get("order_code"));
                    notificationRepository.save(notif);
                });
            } catch (Exception ignored) {}

            return ResponseEntity.ok(Map.of("success", true, "status", status));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to update status: " + e.getMessage()));
        }
    }

    /**
     * Sales Officer tells the Regional Supplier that stock is needed in a particular outlet.
     * 1. Updates psr_orders status to 'REQUESTED_FROM_SUPPLIER'
     * 2. Upserts entry in outlet_requisitions so it is visible in Supplier Requisitions Hub
     * 3. Dispatches AppNotification to Supplier: "Stock Needed: [quantity] cases of [product] in [outlet]"
     * 4. Dispatches AppNotification to PSR
     */
    @PostMapping("/orders/{id}/so-request-supplier")
    public ResponseEntity<?> soRequestSupplierForOrder(@PathVariable Long id, @RequestBody(required = false) Map<String, Object> req) {
        try {
            List<Map<String, Object>> ordList = jdbcTemplate.queryForList("SELECT * FROM psr_orders WHERE id = ?", id);
            if (ordList.isEmpty()) {
                // 1. Try finding in psr_orders by order_code if provided in request
                if (req != null && req.get("order_code") != null) {
                    ordList = jdbcTemplate.queryForList("SELECT * FROM psr_orders WHERE order_code = ?", req.get("order_code").toString().trim());
                }
            }
            if (ordList.isEmpty()) {
                // 2. Fallback: check if id matches an outlet_requisitions record (e.g. from SO requisitions list)
                List<Map<String, Object>> reqList = jdbcTemplate.queryForList("SELECT * FROM outlet_requisitions WHERE id = ?", id);
                if (reqList.isEmpty() && req != null && req.get("order_code") != null) {
                    reqList = jdbcTemplate.queryForList("SELECT * FROM outlet_requisitions WHERE requisition_code = ?", req.get("order_code").toString().trim());
                }
                if (!reqList.isEmpty()) {
                    Map<String, Object> reqRow = reqList.get(0);
                    String code = reqRow.get("requisition_code") != null ? reqRow.get("requisition_code").toString() : "REQ-" + id;
                    Long oId = reqRow.get("outlet_id") != null ? Long.parseLong(reqRow.get("outlet_id").toString()) : 1L;
                    Outlet out = outletRepository.findById(oId).orElse(null);
                    String oName = out != null ? ((out.getFranchiseName() != null ? out.getFranchiseName() : "") + " " + (out.getBranchName() != null ? out.getBranchName() : "")).trim() : "Retail Outlet";
                    Long pId = reqRow.get("product_id") != null ? Long.parseLong(reqRow.get("product_id").toString()) : 1L;
                    Product p = productRepository.findById(pId).orElse(null);
                    String pName = reqRow.get("product_name") != null ? reqRow.get("product_name").toString() : (p != null ? p.getBrand() : "Beverage Product");
                    int qty = reqRow.get("quantity") != null ? Integer.parseInt(reqRow.get("quantity").toString()) : 1;
                    BigDecimal uPrice = reqRow.get("unit_price") != null ? new BigDecimal(reqRow.get("unit_price").toString()) : BigDecimal.valueOf(42.50);
                    BigDecimal tAmt = reqRow.get("total_amount") != null ? new BigDecimal(reqRow.get("total_amount").toString()) : uPrice.multiply(BigDecimal.valueOf(qty));
                    Long resolvedSoId = reqRow.get("sales_officer_id") != null ? Long.parseLong(reqRow.get("sales_officer_id").toString()) : (req != null && req.get("sales_officer_id") != null ? Long.parseLong(req.get("sales_officer_id").toString()) : 1L);
                    Long resolvedSupId = reqRow.get("supplier_id") != null ? Long.parseLong(reqRow.get("supplier_id").toString()) : (req != null && req.get("supplier_id") != null ? Long.parseLong(req.get("supplier_id").toString()) : 1L);

                    List<PreSalesOfficer> soPsrs = psrRepository.findBySalesOfficerId(resolvedSoId);
                    PreSalesOfficer resolvedPsr = !soPsrs.isEmpty() ? soPsrs.get(0) : null;
                    Long resolvedPsrId = resolvedPsr != null ? resolvedPsr.getId() : 1L;
                    String resolvedPsrName = resolvedPsr != null ? resolvedPsr.getName() : "Field PSR";

                    SupplierProfile sp = supplierProfileRepository.findById(resolvedSupId).orElse(null);
                    String supName = sp != null ? sp.getBusinessName() : "Central Supplier";

                    List<Map<String, Object>> existingPo = jdbcTemplate.queryForList("SELECT * FROM psr_orders WHERE order_code = ?", code);
                    if (existingPo.isEmpty()) {
                        jdbcTemplate.update(
                            "INSERT INTO psr_orders (order_code, psr_id, psr_name, sales_officer_id, outlet_id, outlet_name, sub_route, product_id, product_name, quantity, unit_price, total_amount, urgency, status, supplier_id, supplier_name, created_at, updated_at) " +
                            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NORMAL', 'REQUESTED_FROM_SUPPLIER', ?, ?, NOW(), NOW())",
                            code, resolvedPsrId, resolvedPsrName, resolvedSoId, oId, oName, (resolvedPsr != null && resolvedPsr.getSubRoute() != null ? resolvedPsr.getSubRoute() : "Main Sub-Route"),
                            pId, pName, qty, uPrice, tAmt, resolvedSupId, supName
                        );
                        ordList = jdbcTemplate.queryForList("SELECT * FROM psr_orders WHERE order_code = ?", code);
                    } else {
                        ordList = existingPo;
                    }
                }
            }
            if (ordList.isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Order not found."));
            }
            Map<String, Object> ord = ordList.get(0);
            Long actualOrderId = Long.parseLong(ord.get("id").toString());
            Long outletId = Long.parseLong(ord.get("outlet_id").toString());
            Long productId = Long.parseLong(ord.get("product_id").toString());
            int quantity = Integer.parseInt(ord.get("quantity").toString());
            Long psrId = Long.parseLong(ord.get("psr_id").toString());
            Long soId = ord.get("sales_officer_id") != null ? Long.parseLong(ord.get("sales_officer_id").toString()) : 1L;
            if (req != null && req.get("sales_officer_id") != null) {
                try { soId = Long.parseLong(req.get("sales_officer_id").toString()); } catch (Exception ignored) {}
            }
            String orderCode = (String) ord.get("order_code");
            String psrName = ord.get("psr_name") != null ? ord.get("psr_name").toString() : "PSR";
            String outletName = (String) ord.get("outlet_name");
            String productName = (String) ord.get("product_name");
            String urgency = ord.get("urgency") != null ? ord.get("urgency").toString() : "HIGH";

            Product prod = productRepository.findById(productId).orElse(null);
            BigDecimal unitPrice = ord.get("unit_price") != null ? new BigDecimal(ord.get("unit_price").toString()) : (prod != null && prod.getOutletPrice() != null ? prod.getOutletPrice() : BigDecimal.valueOf(42.50));
            BigDecimal totalAmount = ord.get("total_amount") != null ? new BigDecimal(ord.get("total_amount").toString()) : unitPrice.multiply(BigDecimal.valueOf(quantity));

            SalesOfficer so = salesOfficerRepository.findById(soId).orElse(null);
            String soName = so != null ? so.getName() : "Sales Officer";

            PreSalesOfficer psr = psrRepository.findById(psrId).orElse(null);

            // Resolve Target Supplier: strictly route to the supplier whose PSR took/received the order
            Long targetSupplierId = null;
            if (psr != null && psr.getSupplierId() != null && psr.getSupplierId() > 0) {
                targetSupplierId = psr.getSupplierId();
            } else if (ord.get("supplier_id") != null) {
                try { targetSupplierId = Long.parseLong(ord.get("supplier_id").toString()); } catch (Exception ignored) {}
            } else if (req != null && req.get("supplier_id") != null) {
                try { targetSupplierId = Long.parseLong(req.get("supplier_id").toString()); } catch (Exception ignored) {}
            } else if (so != null && so.getSupplierId() != null) {
                targetSupplierId = so.getSupplierId();
            }
            if (targetSupplierId == null) {
                targetSupplierId = 1L;
            }

            SupplierProfile supplierProfile = supplierProfileRepository.findById(targetSupplierId).orElse(null);
            String targetSupplierName = supplierProfile != null ? supplierProfile.getBusinessName() : (psr != null && psr.getSupplierName() != null ? psr.getSupplierName() : "Dhaka Metropolitan & Central Beverage Logistics Hub");
            Long supplierUserId = (supplierProfile != null && supplierProfile.getUserId() != null) ? supplierProfile.getUserId() : 4L;

            // 1. Update order status to REQUESTED_FROM_SUPPLIER, binding with target supplier
            jdbcTemplate.update(
                    "UPDATE psr_orders SET status = 'REQUESTED_FROM_SUPPLIER', sales_officer_id = ?, supplier_id = ?, supplier_name = ?, updated_at = NOW() WHERE id = ?",
                    soId, targetSupplierId, targetSupplierName, actualOrderId
            );

            // 2. Insert or update entry in outlet_requisitions (tagged with supplier_id)
            List<Map<String, Object>> existingReqs = jdbcTemplate.queryForList(
                    "SELECT id FROM outlet_requisitions WHERE requisition_code = ?", orderCode
            );
            String remarks = "Requested by SO " + soName + ": " + quantity + " cases of " + productName + " needed in " + outletName + " (via PSR " + psrName + " from Supplier " + targetSupplierName + ")";
            String reqNotes = "SO Stock Request for Outlet fulfillment from SO purchased stock (Supplier: " + targetSupplierName + ")";

            if (existingReqs.isEmpty()) {
                jdbcTemplate.update(
                        "INSERT INTO outlet_requisitions (requisition_code, outlet_id, product_id, product_name, quantity, unit_price, total_amount, urgency, status, sales_officer_id, supplier_id, outlet_remarks, admin_supplier_notes, created_date, updated_date) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, NOW(), NOW())",
                        orderCode, outletId, productId, productName, quantity, unitPrice, totalAmount, urgency, soId, targetSupplierId, remarks, reqNotes
                );
            } else {
                Long reqId = ((Number) existingReqs.get(0).get("id")).longValue();
                jdbcTemplate.update(
                        "UPDATE outlet_requisitions SET quantity = ?, unit_price = ?, total_amount = ?, urgency = ?, status = 'PENDING', sales_officer_id = ?, supplier_id = ?, outlet_remarks = ?, admin_supplier_notes = ?, updated_date = NOW() WHERE id = ?",
                        quantity, unitPrice, totalAmount, urgency, soId, targetSupplierId, remarks, reqNotes, reqId
                );
            }

            boolean suppressNotification = req != null && Boolean.TRUE.equals(req.get("suppress_notification"));
            String notifCode = (req != null && req.get("batch_order_code") != null) ? req.get("batch_order_code").toString() : orderCode;
            int notifQty = (req != null && req.get("batch_total_quantity") != null)
                    ? Integer.parseInt(req.get("batch_total_quantity").toString())
                    : quantity;
            String notifProduct = (req != null && req.get("batch_product_summary") != null)
                    ? req.get("batch_product_summary").toString()
                    : productName;

            if (!suppressNotification) {
                // 3. Create AppNotification for Supplier
                AppNotification suppNotif = new AppNotification();
                suppNotif.setRecipientRole("SUPPLIER");
                suppNotif.setRecipientUserId(supplierUserId);
                suppNotif.setReferenceId(soId);
                suppNotif.setTitle("Stock Needed: " + notifQty + " cases in " + outletName);
                suppNotif.setMessage("Sales Officer " + soName + " notified that " + notifQty + " cases of " + notifProduct +
                        " is needed in " + outletName + " (via PSR " + psrName + "). Please dispatch stocks to outlet from SO purchased stock.");
                suppNotif.setType("SO_STOCK_REQUEST_FOR_OUTLET");
                suppNotif.setReferenceCode(notifCode);
                notificationRepository.save(suppNotif);

                // 5. Notify PSR as well
                psrRepository.findById(psrId).ifPresent(p -> {
                    AppNotification psrNotif = new AppNotification();
                    psrNotif.setRecipientRole("PSR");
                    psrNotif.setRecipientUserId(p.getUserId() != null ? p.getUserId() : (200L + p.getId()));
                    psrNotif.setReferenceId(p.getId());
                    psrNotif.setTitle("Order " + notifCode + " - Sent to Supplier " + targetSupplierName);
                    psrNotif.setMessage("Sales Officer " + soName + " approved your order and requested Supplier " + targetSupplierName + " to dispatch " + notifQty + " cases of " + notifProduct + " to " + outletName + ".");
                    psrNotif.setType("SO_REQUESTED_SUPPLIER");
                    psrNotif.setReferenceCode(notifCode);
                    notificationRepository.save(psrNotif);
                });
            }

            Map<String, Object> resp = new HashMap<>();
            resp.put("success", true);
            resp.put("status", "REQUESTED_FROM_SUPPLIER");
            resp.put("order_code", orderCode);
            resp.put("outlet_name", outletName);
            resp.put("product_name", productName);
            resp.put("quantity", quantity);
            resp.put("supplier_id", targetSupplierId);
            resp.put("supplier_name", targetSupplierName);
            resp.put("supplier_user_id", supplierUserId);
            resp.put("message", "Notified Supplier (" + targetSupplierName + ") that " + quantity + " cases of " + productName + " is needed in " + outletName);
            return ResponseEntity.ok(resp);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to notify supplier: " + e.getMessage()));
        }
    }

    /**
     * Regional Supplier Dispatches Products for a PSR Order (from SO purchased stock).
     * Crucial: Deducts products directly from the Supplier's depot stock,
     * replenishes the outlet shelf, credits SO wholesale profit, and notifies SO, PSR and Outlet.
     */
    @PostMapping({"/orders/{id}/supplier-dispatch", "/orders/{id}/so-dispatch"})
    public ResponseEntity<?> soDispatchOrder(@PathVariable Long id, @RequestBody(required = false) Map<String, Object> req) {
        try {
            List<Map<String, Object>> ordList = jdbcTemplate.queryForList("SELECT * FROM psr_orders WHERE id = ?", id);
            if (ordList.isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Order not found."));
            }
            Map<String, Object> ord = ordList.get(0);
            Long outletId = Long.parseLong(ord.get("outlet_id").toString());
            Long productId = Long.parseLong(ord.get("product_id").toString());
            int quantity = Integer.parseInt(ord.get("quantity").toString());
            Long psrId = Long.parseLong(ord.get("psr_id").toString());
            Long soId = ord.get("sales_officer_id") != null ? Long.parseLong(ord.get("sales_officer_id").toString()) : 1L;
            String orderCode = (String) ord.get("order_code");
            String psrName = ord.get("psr_name") != null ? ord.get("psr_name").toString() : "PSR";
            String outletName = (String) ord.get("outlet_name");
            String productName = (String) ord.get("product_name");

            // 1. Update order status to DISPATCHED
            jdbcTemplate.update(
                    "UPDATE psr_orders SET status = 'DISPATCHED', updated_at = NOW() WHERE id = ?",
                    id
            );

            // 2. Also update corresponding outlet_requisitions row if any
            try {
                jdbcTemplate.update(
                        "UPDATE outlet_requisitions SET status = 'FULFILLED', admin_supplier_notes = 'Dispatched from Supplier Depot by Sales Officer', updated_date = NOW() " +
                        "WHERE requisition_code = ? OR (outlet_id = ? AND product_id = ? AND status IN ('PENDING', 'PENDING_PSR', 'SUBMITTED_TO_PSR'))",
                        orderCode, outletId, productId
                );
            } catch (Exception ignored) {}

            // 3. Deduct from Supplier depot stock (district_inventory) since stocks are with the supplier
            Outlet outlet = outletRepository.findById(outletId).orElse(null);
            Long districtId = (outlet != null && outlet.getDistrictId() != null) ? outlet.getDistrictId() : 1L;
            int remainingSupplierStock = 0;

            var distInvOpt = districtInventoryRepository.findByDistrictIdAndProductId(districtId, productId);
            if (distInvOpt.isPresent()) {
                DistrictInventory di = distInvOpt.get();
                remainingSupplierStock = Math.max(0, di.getCurrentStock() - quantity);
                di.setCurrentStock(remainingSupplierStock);
                districtInventoryRepository.save(di);
            }

            // 4. Replenish outlet shop_inventory
            Optional<ShopInventory> invOpt = inventoryRepository.findByBranchIdAndProductId(outletId, productId);
            ShopInventory inv;
            if (invOpt.isPresent()) {
                inv = invOpt.get();
                inv.setStockQuantity(inv.getStockQuantity() + quantity);
                inv.setUpdatedDate(LocalDateTime.now());
            } else {
                inv = new ShopInventory(outletId, productId, quantity);
                inv.setUpdatedDate(LocalDateTime.now());
            }
            inventoryRepository.save(inv);

            // 4b. If this order is a unified trade offer package, also replenish the free bonus product stock!
            try {
                Long freeProductId = ord.get("free_product_id") != null ? Long.parseLong(ord.get("free_product_id").toString()) : null;
                int freeQty = ord.get("free_quantity") != null ? Integer.parseInt(ord.get("free_quantity").toString()) : 0;
                if (freeProductId != null && freeQty > 0) {
                    int freeBpc = productRepository.findById(freeProductId)
                            .map(p -> p.getBottlesPerCase() != null && p.getBottlesPerCase() > 0 ? p.getBottlesPerCase() : 24)
                            .orElse(24);
                    // Deduct free bottles from supplier depot stock (convert cases + loose bottles)
                    var freeDistInvOpt = districtInventoryRepository.findByDistrictIdAndProductId(districtId, freeProductId);
                    if (freeDistInvOpt.isPresent()) {
                        DistrictInventory fdi = freeDistInvOpt.get();
                        int curCases = fdi.getCurrentStock() != null ? fdi.getCurrentStock() : 0;
                        int curLoose = fdi.getLooseBottles() != null ? fdi.getLooseBottles() : 0;
                        long totalBottles = Math.max(0L, (long) curCases * freeBpc + curLoose - freeQty);
                        fdi.setCurrentStock((int) (totalBottles / freeBpc));
                        fdi.setLooseBottles((int) (totalBottles % freeBpc));
                        districtInventoryRepository.save(fdi);
                    }
                    // Replenish outlet shop_inventory with whole free cases if applicable
                    int freeCasesForShop = freeQty / freeBpc;
                    if (freeCasesForShop > 0) {
                        Optional<ShopInventory> freeInvOpt = inventoryRepository.findByBranchIdAndProductId(outletId, freeProductId);
                        ShopInventory freeInv;
                        if (freeInvOpt.isPresent()) {
                            freeInv = freeInvOpt.get();
                            freeInv.setStockQuantity(freeInv.getStockQuantity() + freeCasesForShop);
                            freeInv.setUpdatedDate(LocalDateTime.now());
                        } else {
                            freeInv = new ShopInventory(outletId, freeProductId, freeCasesForShop);
                            freeInv.setUpdatedDate(LocalDateTime.now());
                        }
                        inventoryRepository.save(freeInv);
                    }
                }
            } catch (Exception ex) {
                System.err.println("[soDispatchOrder] Note on free package stock fulfillment: " + ex.getMessage());
            }

            // 5. Record Sales Officer Distribution (SO earns 0 profit; SO only achieves monthly target)
            Product prod = productRepository.findById(productId).orElse(null);
            BigDecimal costPrice = (prod != null && prod.getSupplierPrice() != null) ? prod.getSupplierPrice() : BigDecimal.valueOf(35);
            BigDecimal salePrice = (prod != null && prod.getOutletPrice() != null) ? prod.getOutletPrice() : costPrice.multiply(BigDecimal.valueOf(1.15));
            BigDecimal totalCost = costPrice.multiply(BigDecimal.valueOf(quantity));
            BigDecimal totalRevenue = salePrice.multiply(BigDecimal.valueOf(quantity));
            BigDecimal profitEarned = BigDecimal.ZERO;

            try {
                jdbcTemplate.update(
                        "INSERT INTO sales_officer_distributions (sales_officer_id, outlet_id, product_id, quantity, cost_price, sale_price, total_cost, total_revenue, profit_earned, notes, distribution_date) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())",
                        soId, outletId, productId, quantity, costPrice, salePrice, totalCost, totalRevenue, profitEarned,
                        "Dispatched from Supplier Depot for PSR order " + orderCode
                );
            } catch (Exception ignored) {}

            SalesOfficer so = salesOfficerRepository.findById(soId).orElse(null);
            String soName = so != null ? so.getName() : "Sales Officer";

            // 6. Notify PSR that SO accepted and dispatched the products from supplier stock
            PreSalesOfficer psr = psrRepository.findById(psrId).orElse(null);
            if (psr != null) {
                AppNotification psrNotif = new AppNotification();
                psrNotif.setRecipientRole("PSR");
                psrNotif.setRecipientUserId(psr.getUserId() != null ? psr.getUserId() : 200L + psr.getId());
                psrNotif.setReferenceId(psr.getId());
                psrNotif.setTitle("Products Dispatched by Sales Officer " + soName);
                psrNotif.setMessage("Sales Officer " + soName + " dispatched " + quantity + " cases of " + productName +
                        " for " + outletName + ". Deducted from supplier depot stock (Depot Remaining: " + remainingSupplierStock + " cases).");
                psrNotif.setType("SO_ORDER_DISPATCHED");
                psrNotif.setReferenceCode(orderCode);
                notificationRepository.save(psrNotif);
            }

            // 7. Notify Outlet
            Long outletUserId = (outlet != null && outlet.getOutletId() != null) ? outlet.getOutletId() : outletId;
            AppNotification outNotif = new AppNotification();
            outNotif.setRecipientRole("OUTLET");
            outNotif.setRecipientUserId(outletUserId);
            outNotif.setReferenceId(outletId);
            outNotif.setTitle("Stock Dispatched & Delivered");
            outNotif.setMessage("Stock shipment of " + quantity + " units of " + productName +
                    " has been dispatched from supplier depot by Sales Officer " + soName + " and delivered to your outlet shelf. Inventory replenished!");
            outNotif.setType("PSR_STOCK_DISPATCHED");
            outNotif.setReferenceCode(orderCode);
            notificationRepository.save(outNotif);

            // 8. Notify Supplier that stock has been dispatched from their depot
            try {
                Long targetSupplierId = null;
                if (psr != null && psr.getSupplierId() != null && psr.getSupplierId() > 0) {
                    targetSupplierId = psr.getSupplierId();
                } else if (ord.get("supplier_id") != null) {
                    try { targetSupplierId = Long.parseLong(ord.get("supplier_id").toString()); } catch (Exception ignored) {}
                } else if (so != null && so.getSupplierId() != null) {
                    targetSupplierId = so.getSupplierId();
                }
                if (targetSupplierId == null) targetSupplierId = 1L;

                SupplierProfile supplier = supplierProfileRepository.findById(targetSupplierId).orElse(null);
                Long supplierUserId = (supplier != null && supplier.getUserId() != null) ? supplier.getUserId() : 4L;

                AppNotification supNotif = new AppNotification();
                supNotif.setRecipientRole("SUPPLIER");
                supNotif.setRecipientUserId(supplierUserId);
                supNotif.setTitle("Stock Dispatched: " + quantity + " cases of " + productName);
                supNotif.setMessage("Dispatched " + quantity + " cases of " + productName +
                        " to outlet " + outletName + " from SO purchased stock (Depot Remaining: " + remainingSupplierStock + " cases).");
                supNotif.setType("STOCK_DISPATCHED");
                supNotif.setReferenceCode(orderCode);
                supNotif.setReferenceId(productId);
                notificationRepository.save(supNotif);
            } catch (Exception ignored) {}

            // 9. Notify Sales Officer that the stock has been dispatched to outlet by Supplier
            if (so != null) {
                try {
                    AppNotification soDispatchedNotif = new AppNotification();
                    soDispatchedNotif.setRecipientRole("SALES_OFFICER");
                    soDispatchedNotif.setRecipientUserId(so.getUserId() != null ? so.getUserId() : (100L + so.getId()));
                    soDispatchedNotif.setReferenceId(so.getId());
                    soDispatchedNotif.setTitle("Stock Dispatched by Supplier to " + outletName);
                    soDispatchedNotif.setMessage("Supplier has dispatched " + quantity + " cases of " + productName +
                            " to " + outletName + " from your purchased stock. Profit (+৳" + String.format(Locale.US, "%.2f", profitEarned.doubleValue()) +
                            ") credited to your wholesale ledger.");
                    soDispatchedNotif.setType("SUPPLIER_DISPATCHED_TO_OUTLET");
                    soDispatchedNotif.setReferenceCode(orderCode);
                    notificationRepository.save(soDispatchedNotif);
                } catch (Exception ignored) {}
            }

            Map<String, Object> resp = new HashMap<>();
            resp.put("success", true);
            resp.put("message", "Products dispatched from supplier stock successfully! Outlet shelf replenished.");
            resp.put("order_id", id);
            resp.put("order_code", orderCode);
            resp.put("outlet_shelf_stock", inv.getStockQuantity());
            resp.put("supplier_depot_stock", remainingSupplierStock);
            resp.put("profit_earned", profitEarned);

            return ResponseEntity.ok(resp);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to dispatch stock: " + e.getMessage()));
        }
    }

    /**
     * PSR Direct Dispatch to Outlet is disabled.
     * All stocks to outlets are dispatched exclusively by Regional Suppliers (from SO purchased stock).
     */
    @PostMapping("/orders/{id}/dispatch")
    public ResponseEntity<?> dispatchOrderToOutlet(@PathVariable Long id, @RequestBody(required = false) Map<String, Object> req) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(ApiResponse.fail(
                "Direct supply by PSR is disabled. All stocks are supplied and dispatched to outlets exclusively by Regional Suppliers."
        ));
    }

    /**
     * PSR Logs an Outlet Product Refund / Return Request.
     */
    @PostMapping("/refunds")
    public ResponseEntity<?> createRefundRequest(@RequestBody Map<String, Object> req) {
        try {
            Long psrId = Long.parseLong(req.get("psr_id").toString());
            PreSalesOfficer psr = psrRepository.findById(psrId)
                    .orElseThrow(() -> new RuntimeException("Pre-Sales Officer with ID " + psrId + " not found."));

            Long outletId = Long.parseLong(req.get("outlet_id").toString());
            Outlet outlet = outletRepository.findById(outletId)
                    .orElseThrow(() -> new RuntimeException("Outlet with ID " + outletId + " not found."));

            Long productId = Long.parseLong(req.get("product_id").toString());
            Product product = productRepository.findById(productId)
                    .orElseThrow(() -> new RuntimeException("Product with ID " + productId + " not found."));

            int quantity = Integer.parseInt(req.get("quantity").toString());
            if (quantity <= 0) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Refund quantity must be at least 1."));
            }

            BigDecimal unitPrice = product.getOutletPrice() != null ? product.getOutletPrice() : product.getBasePrice();
            if (req.containsKey("unit_price") && req.get("unit_price") != null) {
                try {
                    unitPrice = new BigDecimal(req.get("unit_price").toString());
                } catch (Exception ignored) {}
            }

            BigDecimal refundAmount = unitPrice.multiply(BigDecimal.valueOf(quantity));
            String reason = (String) req.getOrDefault("reason", "DAMAGED_LEAKAGE");
            String outletRemarks = (String) req.get("outlet_remarks");
            String psrNotes = (String) req.get("psr_notes");

            String refundCode = "PSR-REF-" + (1000 + (int)(Math.random() * 9000));
            String outletName = (outlet.getFranchiseName() != null ? outlet.getFranchiseName() : "") + " " +
                                (outlet.getBranchName() != null ? outlet.getBranchName() : "");
            String productName = product.getBrand() + " " + (product.getFlavorVariant() != null ? product.getFlavorVariant() : "");

            jdbcTemplate.update(
                    "INSERT INTO psr_refund_requests (refund_code, psr_id, psr_name, sales_officer_id, outlet_id, outlet_name, sub_route, " +
                    "product_id, product_name, quantity, unit_price, refund_amount, reason, status, outlet_remarks, psr_notes, created_at, updated_at) " +
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED_TO_SO', ?, ?, NOW(), NOW())",
                    refundCode, psr.getId(), psr.getName(), psr.getSalesOfficerId(), outlet.getOutletId(),
                    outletName.trim(), psr.getSubRoute(), product.getProductId(), productName.trim(),
                    quantity, unitPrice, refundAmount, reason, outletRemarks, psrNotes
            );

            // Log visit
            try {
                jdbcTemplate.update(
                        "INSERT INTO psr_visit_logs (psr_id, sales_officer_id, outlet_id, outlet_name, visit_type, notes, created_at) " +
                        "VALUES (?, ?, ?, ?, 'REFUND_INSPECTION', ?, NOW())",
                        psr.getId(), psr.getSalesOfficerId(), outlet.getOutletId(), outletName.trim(),
                        "Logged refund " + refundCode + " (" + quantity + " units " + productName.trim() + " - " + reason + ")"
                );
            } catch (Exception ignored) {}

            // Send notification to Sales Officer
            try {
                SalesOfficer so = salesOfficerRepository.findById(psr.getSalesOfficerId()).orElse(null);
                Long soUserId = (so != null && so.getUserId() != null) ? so.getUserId() : 100L + psr.getSalesOfficerId();

                AppNotification notif = new AppNotification();
                notif.setRecipientRole("SALES_OFFICER");
                notif.setRecipientUserId(soUserId);
                notif.setReferenceId(psr.getSalesOfficerId());
                notif.setTitle("Return Permission Requested by PSR " + psr.getName());
                notif.setMessage("PSR " + psr.getName() + " requested return approval for " + quantity + " units of " +
                                productName.trim() + " (Reason: " + reason + ") from " + outletName.trim() + ".");
                notif.setType("NEW_PSR_REFUND");
                notif.setReferenceCode(refundCode);
                notificationRepository.save(notif);
            } catch (Exception ignored) {}

            Map<String, Object> resp = new HashMap<>();
            resp.put("success", true);
            resp.put("refund_code", refundCode);
            resp.put("message", "Refund request " + refundCode + " submitted to Sales Officer for approval.");
            resp.put("refund_amount", refundAmount);

            return ResponseEntity.ok(resp);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to submit refund request: " + e.getMessage()));
        }
    }

    /**
     * Sales Officer Updates Refund Status (e.g. APPROVED_BY_SO, REJECTED, SETTLED).
     */
    @PutMapping("/refunds/{id}/status")
    public ResponseEntity<?> updateRefundStatus(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        try {
            String status = (String) req.get("status");
            String soRemarks = (String) req.get("so_remarks");

            List<Map<String, Object>> refList = jdbcTemplate.queryForList("SELECT * FROM psr_refund_requests WHERE id = ?", id);
            if (refList.isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Refund request not found."));
            }
            Map<String, Object> ref = refList.get(0);

            jdbcTemplate.update(
                    "UPDATE psr_refund_requests SET status = ?, so_remarks = ?, updated_at = NOW() WHERE id = ?",
                    status, soRemarks, id
            );

            // Notify PSR when Sales Officer accepts/approves refund
            try {
                Long psrId = Long.parseLong(ref.get("psr_id").toString());
                psrRepository.findById(psrId).ifPresent(p -> {
                    String title = "APPROVED_BY_SO".equalsIgnoreCase(status)
                            ? "Refund Claim " + ref.get("refund_code") + " Accepted by Sales Officer"
                            : "Refund " + ref.get("refund_code") + ": " + status;
                    String message = "APPROVED_BY_SO".equalsIgnoreCase(status)
                            ? "Sales Officer accepted and approved your return claim for " + ref.get("outlet_name") + " (" + ref.get("product_name") + ")." + (soRemarks != null && !soRemarks.trim().isEmpty() ? " Note: " + soRemarks : "")
                            : "Sales Officer updated refund for " + ref.get("outlet_name") + " to " + status + ".";
                    String notifType = "APPROVED_BY_SO".equalsIgnoreCase(status) ? "SO_REFUND_APPROVED" : "PSR_REFUND_STATUS_UPDATE";

                    AppNotification notif = new AppNotification();
                    notif.setRecipientRole("PSR");
                    notif.setRecipientUserId(p.getUserId() != null ? p.getUserId() : 200L + p.getId());
                    notif.setReferenceId(p.getId());
                    notif.setTitle(title);
                    notif.setMessage(message);
                    notif.setType(notifType);
                    notif.setReferenceCode((String) ref.get("refund_code"));
                    notificationRepository.save(notif);
                });
            } catch (Exception ignored) {}

            return ResponseEntity.ok(Map.of("success", true, "status", status));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to update refund status: " + e.getMessage()));
        }
    }

    /**
     * Log a Field Visit (e.g. Routine check, stock audit).
     */
    @PostMapping("/visit-log")
    public ResponseEntity<?> logVisit(@RequestBody Map<String, Object> req) {
        try {
            Long psrId = Long.parseLong(req.get("psr_id").toString());
            PreSalesOfficer psr = psrRepository.findById(psrId).orElseThrow(() -> new RuntimeException("PSR not found"));

            Long outletId = Long.parseLong(req.get("outlet_id").toString());
            Outlet outlet = outletRepository.findById(outletId).orElseThrow(() -> new RuntimeException("Outlet not found"));

            String visitType = req.getOrDefault("visit_type", "ROUTINE_CHECK").toString();
            String notes = (String) req.get("notes");

            String outletName = (outlet.getFranchiseName() != null ? outlet.getFranchiseName() : "") + " " +
                                (outlet.getBranchName() != null ? outlet.getBranchName() : "");

            jdbcTemplate.update(
                    "INSERT INTO psr_visit_logs (psr_id, sales_officer_id, outlet_id, outlet_name, visit_type, notes, created_at) " +
                    "VALUES (?, ?, ?, ?, ?, ?, NOW())",
                    psr.getId(), psr.getSalesOfficerId(), outlet.getOutletId(), outletName.trim(), visitType, notes
            );

            return ResponseEntity.ok(Map.of("success", true, "message", "Field visit logged successfully."));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to log visit: " + e.getMessage()));
        }
    }

    /**
     * Sales Officer Summary: Aggregate all PSRs, route orders, and refund requests under a specific Sales Officer.
     */
    @GetMapping("/so-summary/{salesOfficerId}")
    public ResponseEntity<?> getSalesOfficerSummary(
            @PathVariable Long salesOfficerId,
            @RequestParam(required = false) Long supplierId) {
        List<PreSalesOfficer> psrs = psrRepository.findBySalesOfficerId(salesOfficerId);
        enrichPsrs(psrs);

        String orderSql = "SELECT * FROM psr_orders WHERE sales_officer_id = ?";
        List<Object> params = new ArrayList<>();
        params.add(salesOfficerId);
        if (supplierId != null) {
            orderSql += " AND (supplier_id = ? OR (supplier_id IS NULL AND ? = 1))";
            params.add(supplierId);
            params.add(supplierId);
        }
        orderSql += " ORDER BY id DESC LIMIT 100";

        List<Map<String, Object>> orders = jdbcTemplate.queryForList(orderSql, params.toArray());

        for (Map<String, Object> o : orders) {
            if (o.get("supplier_id") == null) {
                o.put("supplier_id", 1L);
            }
            if (o.get("supplier_name") == null || o.get("supplier_name").toString().trim().isEmpty()) {
                o.put("supplier_name", "Dhaka Metropolitan & Central Beverage Logistics Hub");
            }
        }

        List<Map<String, Object>> refunds = jdbcTemplate.queryForList(
                "SELECT * FROM psr_refund_requests WHERE sales_officer_id = ? ORDER BY id DESC LIMIT 100",
                salesOfficerId
        );

        int pendingOrdersCount = 0;
        BigDecimal pendingOrdersValue = BigDecimal.ZERO;
        int pendingRefundsCount = 0;
        BigDecimal pendingRefundsValue = BigDecimal.ZERO;

        for (Map<String, Object> o : orders) {
            String st = (String) o.get("status");
            if ("SUBMITTED_TO_SO".equals(st) || "PENDING".equals(st)) {
                pendingOrdersCount++;
                if (o.get("total_amount") != null) {
                    try {
                        pendingOrdersValue = pendingOrdersValue.add(new BigDecimal(o.get("total_amount").toString()));
                    } catch (Exception ignored) {}
                }
            }
        }

        for (Map<String, Object> r : refunds) {
            String st = (String) r.get("status");
            if ("SUBMITTED_TO_SO".equals(st) || "PENDING".equals(st)) {
                pendingRefundsCount++;
                if (r.get("refund_amount") != null) {
                    try {
                        pendingRefundsValue = pendingRefundsValue.add(new BigDecimal(r.get("refund_amount").toString()));
                    } catch (Exception ignored) {}
                }
            }
        }

        Map<String, Object> res = new HashMap<>();
        res.put("psrs", psrs);
        res.put("orders", orders);
        res.put("refunds", refunds);
        res.put("pending_orders_count", pendingOrdersCount);
        res.put("pending_orders_value", pendingOrdersValue);
        res.put("pending_refunds_count", pendingRefundsCount);
        res.put("pending_refunds_value", pendingRefundsValue);

        // Build structured allocated suppliers hierarchy for this SO
        List<SupplierProfile> allSuppliers = supplierProfileRepository.findAll();
        SalesOfficer currentSo = salesOfficerRepository.findById(salesOfficerId).orElse(null);
        List<SupplierProfile> soSuppliers = new ArrayList<>();
        if (currentSo != null && currentSo.getAllocatedSupplierIds() != null && !currentSo.getAllocatedSupplierIds().trim().isEmpty()) {
            Set<Long> sids = Arrays.stream(currentSo.getAllocatedSupplierIds().split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .map(Long::parseLong)
                    .collect(Collectors.toSet());
            for (SupplierProfile sp : allSuppliers) {
                if (sids.contains(sp.getId())) soSuppliers.add(sp);
            }
        }
        if (soSuppliers.isEmpty()) {
            if (currentSo != null && currentSo.getSupplierId() != null) {
                for (SupplierProfile sp : allSuppliers) {
                    if (Objects.equals(sp.getId(), currentSo.getSupplierId())) soSuppliers.add(sp);
                }
            }
            for (SupplierProfile sp : allSuppliers) {
                if (!soSuppliers.contains(sp)) soSuppliers.add(sp);
            }
        }

        List<Map<String, Object>> supplierHierarchy = new ArrayList<>();
        for (SupplierProfile sp : soSuppliers) {
            Map<String, Object> smap = new HashMap<>();
            smap.put("supplier_id", sp.getId());
            smap.put("id", sp.getId());
            smap.put("business_name", sp.getBusinessName());
            smap.put("trade_license_number", sp.getTradeLicenseNumber());
            smap.put("depot_address", sp.getDepotAddress());
            smap.put("phone_number", sp.getPhoneNumber());
            smap.put("division_name", sp.getDivisionName());
            smap.put("is_verified", sp.getIsVerified());

            List<PreSalesOfficer> spPsrs = psrs.stream()
                    .filter(p -> Objects.equals(p.getSupplierId(), sp.getId()) || (p.getSupplierId() == null && sp.getId() == 1L))
                    .collect(Collectors.toList());

            List<Map<String, Object>> spOrders = orders.stream()
                    .filter(o -> {
                        Object sid = o.get("supplier_id");
                        return sid != null && sid.toString().equals(sp.getId().toString());
                    })
                    .collect(Collectors.toList());

            int cases = 0;
            BigDecimal amt = BigDecimal.ZERO;
            for (Map<String, Object> o : spOrders) {
                if (o.get("quantity") != null) cases += ((Number) o.get("quantity")).intValue();
                if (o.get("total_amount") != null) {
                    try {
                        amt = amt.add(new BigDecimal(o.get("total_amount").toString()));
                    } catch (Exception ignored) {}
                }
            }

            smap.put("psrs", spPsrs);
            smap.put("psr_count", spPsrs.size());
            smap.put("transactions", spOrders);
            smap.put("transactions_count", spOrders.size());
            smap.put("total_cases", cases);
            smap.put("total_amount", amt);

            supplierHierarchy.add(smap);
        }

        res.put("allocated_suppliers", supplierHierarchy);

        return ResponseEntity.ok(res);
    }

    private void enrichPsrs(List<PreSalesOfficer> psrs) {
        if (psrs == null || psrs.isEmpty()) return;

        Map<Long, SalesOfficer> soMap = new HashMap<>();
        salesOfficerRepository.findAll().forEach(so -> soMap.put(so.getId(), so));

        Map<Long, String> supplierNames = new HashMap<>();
        try {
            supplierProfileRepository.findAll().forEach(sp -> supplierNames.put(sp.getId(), sp.getBusinessName()));
        } catch (Exception ignored) {}

        // --- BATCH QUERY OPTIMIZATION: 0 database queries inside the loop ---
        Map<Long, Set<Long>> outletIdsByPsr = new HashMap<>();
        Map<String, Set<Long>> outletIdsByRoute = new HashMap<>();
        try {
            jdbcTemplate.query("SELECT outlet_id, assigned_psr_id, LOWER(TRIM(sub_route)) as route FROM outlets",
                    rs -> {
                        Long oid = rs.getLong("outlet_id");
                        Long apsr = rs.getObject("assigned_psr_id") != null ? rs.getLong("assigned_psr_id") : null;
                        String rt = rs.getString("route");
                        if (apsr != null) {
                            outletIdsByPsr.computeIfAbsent(apsr, k -> new HashSet<>()).add(oid);
                        }
                        if (rt != null && !rt.trim().isEmpty()) {
                            outletIdsByRoute.computeIfAbsent(rt.trim(), k -> new HashSet<>()).add(oid);
                        }
                    });
        } catch (Exception ignored) {}

        Map<Long, Integer> activeOrdersByPsr = new HashMap<>();
        try {
            jdbcTemplate.query("SELECT psr_id, COUNT(*) as cnt FROM psr_orders WHERE status IN ('SUBMITTED_TO_SO', 'DRAFT') GROUP BY psr_id",
                    rs -> { activeOrdersByPsr.put(rs.getLong("psr_id"), rs.getInt("cnt")); });
        } catch (Exception ignored) {}

        Map<Long, Integer> pendingRefundsByPsr = new HashMap<>();
        try {
            jdbcTemplate.query("SELECT psr_id, COUNT(*) as cnt FROM psr_refund_requests WHERE status = 'SUBMITTED_TO_SO' GROUP BY psr_id",
                    rs -> { pendingRefundsByPsr.put(rs.getLong("psr_id"), rs.getInt("cnt")); });
        } catch (Exception ignored) {}

        Map<Long, Integer> totalAchievedByPsr = new HashMap<>();
        Map<String, Integer> achievedByPsrProduct = new HashMap<>();
        Map<String, Integer> achievedByPsrCatBrand = new HashMap<>();
        Map<String, Integer> achievedByPsrCat = new HashMap<>();
        Map<String, Integer> achievedByPsrBrand = new HashMap<>();

        try {
            jdbcTemplate.query(
                    "SELECT o.psr_id, o.product_id, LOWER(COALESCE(p.category, '')) as cat, LOWER(COALESCE(p.brand, '')) as br, COALESCE(SUM(o.quantity), 0) as qty " +
                    "FROM psr_orders o LEFT JOIN products p ON o.product_id = p.product_id " +
                    "WHERE o.status != 'CANCELLED' " +
                    "GROUP BY o.psr_id, o.product_id, LOWER(COALESCE(p.category, '')), LOWER(COALESCE(p.brand, ''))",
                    rs -> {
                        long psrId = rs.getLong("psr_id");
                        long prodId = rs.getLong("product_id");
                        String cat = rs.getString("cat");
                        String br = rs.getString("br");
                        int qty = rs.getInt("qty");

                        totalAchievedByPsr.merge(psrId, qty, Integer::sum);
                        achievedByPsrProduct.merge(psrId + "_" + prodId, qty, Integer::sum);
                        if (!cat.isEmpty() && !br.isEmpty()) {
                            achievedByPsrCatBrand.merge(psrId + "_" + cat + "_" + br, qty, Integer::sum);
                        }
                        if (!cat.isEmpty()) {
                            achievedByPsrCat.merge(psrId + "_" + cat, qty, Integer::sum);
                        }
                        if (!br.isEmpty()) {
                            achievedByPsrBrand.merge(psrId + "_" + br, qty, Integer::sum);
                        }
                    }
            );
        } catch (Exception ignored) {}

        for (PreSalesOfficer psr : psrs) {
            if (psr.getSalesOfficerId() != null && soMap.containsKey(psr.getSalesOfficerId())) {
                SalesOfficer so = soMap.get(psr.getSalesOfficerId());
                psr.setSalesOfficerName(so.getName());
                psr.setSalesOfficerCode(so.getOfficerCode());
                if (psr.getSupplierId() == null && so.getSupplierId() != null) {
                    psr.setSupplierId(so.getSupplierId());
                }
            }
            if (psr.getSupplierId() == null) {
                psr.setSupplierId(1L);
            }
            psr.setSupplierName(supplierNames.getOrDefault(psr.getSupplierId(), "Dhaka Metropolitan & Central Beverage Logistics Hub"));

            // Instant in-memory lookups: union of outlets directly assigned to PSR and outlets on PSR's sub-route
            Set<Long> matchedOutletIds = new HashSet<>(outletIdsByPsr.getOrDefault(psr.getId(), Collections.emptySet()));
            if (psr.getSubRoute() != null && !psr.getSubRoute().trim().isEmpty()
                    && !"unassigned".equalsIgnoreCase(psr.getSubRoute().trim())) {
                matchedOutletIds.addAll(outletIdsByRoute.getOrDefault(psr.getSubRoute().trim().toLowerCase(), Collections.emptySet()));
            }
            psr.setOutletCount(matchedOutletIds.size());
            psr.setActiveOrdersCount(activeOrdersByPsr.getOrDefault(psr.getId(), 0));
            psr.setPendingRefundsCount(pendingRefundsByPsr.getOrDefault(psr.getId(), 0));

            // Calculate achieved target cases (supports multiple categories & brands)
            int totalAchieved = 0;
            boolean hasMultiTargets = false;

            if (psr.getTargetsJson() != null && !psr.getTargetsJson().trim().isEmpty()) {
                try {
                    List<Map<String, Object>> targetsList = objectMapper.readValue(
                            psr.getTargetsJson(),
                            new TypeReference<List<Map<String, Object>>>() {}
                    );
                    if (targetsList != null && !targetsList.isEmpty()) {
                        hasMultiTargets = true;
                        for (Map<String, Object> t : targetsList) {
                            Long prodId = t.containsKey("product_id") && t.get("product_id") != null && !t.get("product_id").toString().isEmpty()
                                    ? Long.parseLong(t.get("product_id").toString()) : null;
                            String cat = t.containsKey("category") && t.get("category") != null ? t.get("category").toString().trim().toLowerCase() : null;
                            String brand = t.containsKey("brand") && t.get("brand") != null ? t.get("brand").toString().trim().toLowerCase() : null;

                            Integer tAchieved = 0;
                            if (prodId != null && prodId > 0) {
                                tAchieved = achievedByPsrProduct.getOrDefault(psr.getId() + "_" + prodId, 0);
                            } else if (cat != null && !cat.isEmpty() && brand != null && !brand.isEmpty()) {
                                tAchieved = achievedByPsrCatBrand.getOrDefault(psr.getId() + "_" + cat + "_" + brand, 0);
                            } else if (cat != null && !cat.isEmpty()) {
                                tAchieved = achievedByPsrCat.getOrDefault(psr.getId() + "_" + cat, 0);
                            } else if (brand != null && !brand.isEmpty()) {
                                tAchieved = achievedByPsrBrand.getOrDefault(psr.getId() + "_" + brand, 0);
                            }

                            int itemAchieved = (tAchieved != null ? tAchieved : 0);
                            t.put("achieved_cases", itemAchieved);
                            int tTarget = t.containsKey("target_cases") && t.get("target_cases") != null ? Integer.parseInt(t.get("target_cases").toString()) : 0;
                            int tPct = tTarget > 0 ? Math.min(100, Math.round((itemAchieved * 100.0f) / tTarget)) : 0;
                            t.put("achievement_percentage", tPct);
                            totalAchieved += itemAchieved;
                        }
                        psr.setTargets(targetsList);
                    }
                } catch (Exception e) {
                    psr.setTargets(Collections.emptyList());
                }
            }

            if (!hasMultiTargets) {
                if (psr.getTargetProductId() != null && psr.getTargetProductId() > 0) {
                    totalAchieved = achievedByPsrProduct.getOrDefault(psr.getId() + "_" + psr.getTargetProductId(), 0);
                } else {
                    totalAchieved = totalAchievedByPsr.getOrDefault(psr.getId(), 0);
                }
            }

            psr.setAchievedCases(totalAchieved);
        }
    }

    private List<Map<String, Object>> getOutletsForPsr(PreSalesOfficer psr) {
        String psrSubRoute = psr.getSubRoute() != null ? psr.getSubRoute().trim() : "";
        List<String> routeTokens = new ArrayList<>();
        if (!psrSubRoute.isEmpty() && !"General Sub-Route".equalsIgnoreCase(psrSubRoute)) {
            for (String token : psrSubRoute.split(",")) {
                String t = token.trim();
                if (!t.isEmpty() && !"General Sub-Route".equalsIgnoreCase(t)) {
                    routeTokens.add(t);
                }
            }
        }
        List<Map<String, Object>> list;
        if (!routeTokens.isEmpty()) {
            String placeholders = String.join(",", Collections.nCopies(routeTokens.size(), "LOWER(?)"));
            List<Object> params = new ArrayList<>();
            params.add(psr.getId());
            params.addAll(routeTokens);
            list = jdbcTemplate.queryForList(
                "SELECT outlet_id, franchise_name, branch_name, outlet_name, location_address AS address, contact_phone AS phone_number, district_id, sub_route, assigned_psr_id " +
                "FROM outlets WHERE assigned_psr_id = ? OR LOWER(TRIM(COALESCE(sub_route, ''))) IN (" + placeholders + ") ORDER BY outlet_id ASC",
                params.toArray()
            );
        } else {
            list = jdbcTemplate.queryForList(
                "SELECT outlet_id, franchise_name, branch_name, outlet_name, location_address AS address, contact_phone AS phone_number, district_id, sub_route, assigned_psr_id " +
                "FROM outlets WHERE assigned_psr_id = ? ORDER BY outlet_id ASC",
                psr.getId()
            );
        }

        // Enrich outlets with real-time shop inventory for visits
        List<Product> allProds = productRepository.findAll();
        List<Long> outIds = new ArrayList<>();
        for (Map<String, Object> o : list) {
            if (o.get("outlet_id") != null) {
                try {
                    outIds.add(Long.parseLong(o.get("outlet_id").toString()));
                } catch (Exception ignored) {}
            }
        }

        Map<Long, List<Map<String, Object>>> invByOutlet = new HashMap<>();
        if (!outIds.isEmpty()) {
            String inSql = String.join(",", Collections.nCopies(outIds.size(), "?"));
            List<Map<String, Object>> allInvs = jdbcTemplate.queryForList(
                    "SELECT si.branch_id, si.product_id, si.stock_quantity, p.brand, p.flavor_variant, p.size_volume, p.packaging, p.sku, p.outlet_price, p.base_price " +
                    "FROM shop_inventory si JOIN products p ON si.product_id = p.product_id " +
                    "WHERE si.branch_id IN (" + inSql + ")",
                    outIds.toArray()
            );
            for (Map<String, Object> row : allInvs) {
                Long bId = Long.parseLong(row.get("branch_id").toString());
                invByOutlet.computeIfAbsent(bId, k -> new ArrayList<>()).add(row);
            }
        }

        for (Map<String, Object> o : list) {
            Long outId = o.get("outlet_id") != null ? Long.parseLong(o.get("outlet_id").toString()) : null;
            if (outId != null) {
                List<Map<String, Object>> inv = new ArrayList<>(invByOutlet.getOrDefault(outId, Collections.emptyList()));
                Set<Long> foundProductIds = new HashSet<>();
                for (Map<String, Object> row : inv) {
                    if (row.get("product_id") != null) {
                        foundProductIds.add(Long.parseLong(row.get("product_id").toString()));
                    }
                }
                for (Product prod : allProds) {
                    if (!foundProductIds.contains(prod.getProductId())) {
                        Map<String, Object> defRow = new HashMap<>();
                        defRow.put("product_id", prod.getProductId());
                        defRow.put("stock_quantity", 0);
                        defRow.put("brand", prod.getBrand());
                        defRow.put("flavor_variant", prod.getFlavorVariant());
                        defRow.put("size_volume", prod.getSizeVolume());
                        defRow.put("packaging", prod.getPackaging());
                        defRow.put("sku", prod.getSku());
                        defRow.put("outlet_price", prod.getOutletPrice());
                        defRow.put("base_price", prod.getBasePrice());
                        inv.add(defRow);
                    }
                }
                o.put("inventory", inv);
                int totalStock = 0;
                for (Map<String, Object> row : inv) {
                    if (row.get("stock_quantity") != null) {
                        try {
                            totalStock += Integer.parseInt(row.get("stock_quantity").toString());
                        } catch (Exception ignored) {}
                    }
                }
                o.put("total_shelf_stock", totalStock);
            }
        }

        return list;
    }

    /**
     * Get sub-routes and shops available in the Sales Officer's territory.
     * When selecting a sub-route, filters shops under that sub-route and shows all area shops.
     */
    @GetMapping("/free-stock-claims")
    public ResponseEntity<?> getFreeStockClaims(
            @RequestParam(required = false) Long psrId,
            @RequestParam(required = false) Long supplierId,
            @RequestParam(required = false) String status) {
        try {
            StringBuilder sql = new StringBuilder(
                "SELECT id, order_code, psr_id, psr_name, sales_officer_id, outlet_id, outlet_name, " +
                "supplier_id, supplier_name, district_id, purchased_product_id, purchased_product_name, purchased_quantity, " +
                "free_product_id, free_product_name, free_quantity, status, compensated_requisition_id, compensated_requisition_code, " +
                "compensated_by, created_at, compensated_at " +
                "FROM psr_free_stock_claims WHERE 1=1 "
            );
            List<Object> params = new ArrayList<>();
            if (psrId != null) {
                sql.append("AND psr_id = ? ");
                params.add(psrId);
            }
            if (supplierId != null) {
                sql.append("AND supplier_id = ? ");
                params.add(supplierId);
            }
            if (status != null && !status.trim().isEmpty() && !"ALL".equalsIgnoreCase(status.trim())) {
                sql.append("AND UPPER(status) = UPPER(?) ");
                params.add(status.trim());
            }
            sql.append("ORDER BY created_at DESC, id DESC");
            List<Map<String, Object>> claims = jdbcTemplate.queryForList(sql.toString(), params.toArray());
            return ResponseEntity.ok(claims);
        } catch (Exception e) {
            return ResponseEntity.ok(Collections.emptyList());
        }
    }

    @PostMapping("/free-stock-claims/{id}/compensate")
    public ResponseEntity<?> compensateFreeStockClaim(@PathVariable Long id) {
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, supplier_id, district_id, free_product_id, free_product_name, free_quantity, status " +
                "FROM psr_free_stock_claims WHERE id = ?",
                id
            );
            if (rows.isEmpty()) {
                return ResponseEntity.notFound().build();
            }
            Map<String, Object> c = rows.get(0);
            if ("COMPENSATED".equalsIgnoreCase(String.valueOf(c.get("status")))) {
                return ResponseEntity.ok(Map.of("success", true, "message", "Already compensated."));
            }
            Long supplierId = ((Number) c.get("supplier_id")).longValue();
            Long districtId = c.get("district_id") != null ? ((Number) c.get("district_id")).longValue() : 1L;
            Long freeProductId = ((Number) c.get("free_product_id")).longValue();
            int freeQty = ((Number) c.get("free_quantity")).intValue();
            String freeProdLabel = c.get("free_product_name") != null
                    ? c.get("free_product_name").toString()
                    : ("Product #" + freeProductId);

            SupplierProfile sp = supplierProfileRepository.findById(supplierId).orElse(null);
            Long targetDistrictId = (sp != null && sp.getPrimaryDistrictId() != null) ? sp.getPrimaryDistrictId() : districtId;

            // 1. Deduct Superadmin's central stock for the compensated product (convert free bottles to whole cases)
            int freeBpc = productRepository.findById(freeProductId)
                    .map(p -> p.getBottlesPerCase() != null && p.getBottlesPerCase() > 0 ? p.getBottlesPerCase() : 24)
                    .orElse(24);
            int centralCasesToDeduct = freeQty / freeBpc;
            if (centralCasesToDeduct > 0) {
                jdbcTemplate.update(
                    "UPDATE central_inventory SET available_stock = GREATEST(COALESCE(available_stock, 0) - ?, 0), updated_at = CURRENT_TIMESTAMP WHERE product_id = ?",
                    centralCasesToDeduct, freeProductId
                );
            }
            ProductController.invalidateCatalogCache();

            // 2. Credit free bottles back to supplier's main stash (district_inventory) at zero cost
            DistrictInventory inv = districtInventoryRepository
                    .findByDistrictIdAndProductId(targetDistrictId, freeProductId)
                    .orElseGet(() -> {
                        DistrictInventory di = new DistrictInventory();
                        di.setDistrictId(targetDistrictId);
                        di.setProductId(freeProductId);
                        di.setCurrentStock(0);
                        di.setReservedStock(0);
                        di.setLooseBottles(0);
                        return di;
                    });
            int curCases = inv.getCurrentStock() != null ? inv.getCurrentStock() : 0;
            int curLoose = inv.getLooseBottles() != null ? inv.getLooseBottles() : 0;
            long totalBottles = (long) curCases * freeBpc + curLoose + freeQty;
            inv.setCurrentStock((int) (totalBottles / freeBpc));
            inv.setLooseBottles((int) (totalBottles % freeBpc));
            districtInventoryRepository.save(inv);

            String compCode = "ALLOT-FREE-" + id;
            jdbcTemplate.update(
                "UPDATE psr_free_stock_claims SET status = 'COMPENSATED', compensated_requisition_code = ?, " +
                "compensated_by = 'Superadmin', compensated_at = CURRENT_TIMESTAMP WHERE id = ?",
                compCode, id
            );

            // 3. Notify Supplier that their stock has been updated (clicking leads to Sales Insights)
            try {
                AppNotification notif = new AppNotification();
                notif.setRecipientRole("SUPPLIER");
                notif.setRecipientUserId(sp != null && sp.getUserId() != null ? sp.getUserId() : 4L);
                notif.setTitle("Free Stock Compensated & Depot Updated");
                notif.setMessage("Superadmin compensated +" + freeQty + " cases of " + freeProdLabel + " (" + compCode + "). Your depot stock has been updated in Sales Insights.");
                notif.setType("FREE_STOCK_COMPENSATED");
                notif.setReferenceCode(compCode);
                notif.setReferenceId(id);
                notificationRepository.save(notif);
            } catch (Exception ignored) {}

            // 4. Record receipt in Supplier's Commercial Ledger (supplier_transactions)
            try {
                String txCode = "TXN-FREE-" + System.currentTimeMillis() + "-" + (100 + new Random().nextInt(900));
                jdbcTemplate.update(
                    "INSERT INTO supplier_transactions (transaction_code, supplier_id, reference_code, type, entry_type, amount, payment_method, description, status, created_at) " +
                    "VALUES (?, ?, ?, 'FREE_STOCK_COMPENSATION', 'CREDIT', 0.00, 'FREE_STOCK_ALLOTMENT', ?, 'COMPLETED', NOW())",
                    txCode, supplierId, compCode,
                    "Free stock compensation receipt: +" + freeQty + " cases of " + freeProdLabel + " allotted by Superadmin (" + compCode + ") to depot stock (৳0.00)."
                );
            } catch (Exception ignored) {}

            return ResponseEntity.ok(Map.of(
                "success", true,
                "compensated_requisition_code", compCode,
                "supplier_id", supplierId,
                "free_quantity", freeQty
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to allot free stock: " + e.getMessage()));
        }
    }

    @PostMapping("/free-stock-claims/compensate-bulk")
    public ResponseEntity<?> compensateFreeStockClaimsBulk(@RequestBody Map<String, Object> body) {
        try {
            Object rawIds = body != null ? body.get("claim_ids") : null;
            if (!(rawIds instanceof List) || ((List<?>) rawIds).isEmpty()) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("claim_ids list is required."));
            }
            List<Long> claimIds = new ArrayList<>();
            for (Object o : (List<?>) rawIds) {
                if (o != null) {
                    try { claimIds.add(Long.parseLong(o.toString())); } catch (Exception ignored) {}
                }
            }
            if (claimIds.isEmpty()) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("No valid claim_ids provided."));
            }

            String placeholders = String.join(",", Collections.nCopies(claimIds.size(), "?"));
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, supplier_id, district_id, free_product_id, free_product_name, free_quantity, status " +
                "FROM psr_free_stock_claims WHERE id IN (" + placeholders + ") AND UPPER(COALESCE(status, '')) != 'COMPENSATED'",
                claimIds.toArray()
            );
            if (rows.isEmpty()) {
                return ResponseEntity.ok(Map.of("success", true, "message", "All selected claims are already compensated."));
            }

            // Group pending claims by supplier_id
            Map<Long, List<Map<String, Object>>> bySupplier = new LinkedHashMap<>();
            for (Map<String, Object> r : rows) {
                Long sid = ((Number) r.get("supplier_id")).longValue();
                bySupplier.computeIfAbsent(sid, k -> new ArrayList<>()).add(r);
            }

            List<String> compCodes = new ArrayList<>();
            int grandTotalQty = 0;

            for (Map.Entry<Long, List<Map<String, Object>>> supEntry : bySupplier.entrySet()) {
                Long supplierId = supEntry.getKey();
                List<Map<String, Object>> supClaims = supEntry.getValue();
                SupplierProfile sp = supplierProfileRepository.findById(supplierId).orElse(null);
                Long fallbackDistId = supClaims.get(0).get("district_id") != null
                        ? ((Number) supClaims.get(0).get("district_id")).longValue()
                        : 1L;
                Long targetDistrictId = (sp != null && sp.getPrimaryDistrictId() != null) ? sp.getPrimaryDistrictId() : fallbackDistId;

                // Aggregate total free quantity per product for this supplier
                Map<Long, Integer> qtyByProd = new LinkedHashMap<>();
                Map<Long, String> nameByProd = new LinkedHashMap<>();
                List<Long> supClaimIds = new ArrayList<>();
                int supTotalQty = 0;

                for (Map<String, Object> c : supClaims) {
                    Long cid = ((Number) c.get("id")).longValue();
                    Long fpid = ((Number) c.get("free_product_id")).longValue();
                    int fqty = ((Number) c.get("free_quantity")).intValue();
                    String fname = c.get("free_product_name") != null ? c.get("free_product_name").toString() : ("Product #" + fpid);
                    supClaimIds.add(cid);
                    qtyByProd.put(fpid, qtyByProd.getOrDefault(fpid, 0) + fqty);
                    nameByProd.putIfAbsent(fpid, fname);
                    supTotalQty += fqty;
                }

                // 1. Deduct Superadmin central stock & credit Supplier depot stock per product
                List<String> summaryParts = new ArrayList<>();
                for (Map.Entry<Long, Integer> pe : qtyByProd.entrySet()) {
                    Long fpid = pe.getKey();
                    int qty = pe.getValue();
                    String fname = nameByProd.getOrDefault(fpid, "Product #" + fpid);
                    summaryParts.add("+" + qty + " btl " + fname);

                    int freeBpc = productRepository.findById(fpid)
                            .map(p -> p.getBottlesPerCase() != null && p.getBottlesPerCase() > 0 ? p.getBottlesPerCase() : 24)
                            .orElse(24);
                    int centralCases = qty / freeBpc;
                    if (centralCases > 0) {
                        jdbcTemplate.update(
                            "UPDATE central_inventory SET available_stock = GREATEST(COALESCE(available_stock, 0) - ?, 0), updated_at = CURRENT_TIMESTAMP WHERE product_id = ?",
                            centralCases, fpid
                        );
                    }

                    DistrictInventory inv = districtInventoryRepository
                            .findByDistrictIdAndProductId(targetDistrictId, fpid)
                            .orElseGet(() -> {
                                DistrictInventory di = new DistrictInventory();
                                di.setDistrictId(targetDistrictId);
                                di.setProductId(fpid);
                                di.setCurrentStock(0);
                                di.setReservedStock(0);
                                di.setLooseBottles(0);
                                return di;
                            });
                    int curCases = inv.getCurrentStock() != null ? inv.getCurrentStock() : 0;
                    int curLoose = inv.getLooseBottles() != null ? inv.getLooseBottles() : 0;
                    long totalBottles = (long) curCases * freeBpc + curLoose + qty;
                    inv.setCurrentStock((int) (totalBottles / freeBpc));
                    inv.setLooseBottles((int) (totalBottles % freeBpc));
                    districtInventoryRepository.save(inv);
                }
                ProductController.invalidateCatalogCache();

                // 2. Mark all claims for this supplier COMPENSATED under one bulk code
                String compCode = "ALLOT-FREE-BLK-" + (1000 + new Random().nextInt(9000)) + "-" + supClaimIds.get(0);
                compCodes.add(compCode);
                grandTotalQty += supTotalQty;

                String supPh = String.join(",", Collections.nCopies(supClaimIds.size(), "?"));
                List<Object> updParams = new ArrayList<>();
                updParams.add(compCode);
                updParams.addAll(supClaimIds);
                jdbcTemplate.update(
                    "UPDATE psr_free_stock_claims SET status = 'COMPENSATED', compensated_requisition_code = ?, " +
                    "compensated_by = 'Superadmin', compensated_at = CURRENT_TIMESTAMP WHERE id IN (" + supPh + ")",
                    updParams.toArray()
                );

                String prodSummary = String.join(", ", summaryParts);

                // 3. Send one consolidated notification to Supplier
                try {
                    AppNotification notif = new AppNotification();
                    notif.setRecipientRole("SUPPLIER");
                    notif.setRecipientUserId(sp != null && sp.getUserId() != null ? sp.getUserId() : 4L);
                    notif.setTitle("Bulk Free Stock Compensated & Depot Updated");
                    notif.setMessage("Superadmin compensated " + supTotalQty + " free cases (" + prodSummary + ") across " + supClaimIds.size() + " order(s) [" + compCode + "]. Your depot stock has been updated in Sales Insights.");
                    notif.setType("FREE_STOCK_COMPENSATED");
                    notif.setReferenceCode(compCode);
                    notif.setReferenceId(supClaimIds.get(0));
                    notificationRepository.save(notif);
                } catch (Exception ignored) {}

                // 4. Record one consolidated receipt in Supplier's Commercial Ledger
                try {
                    String txCode = "TXN-FREE-" + System.currentTimeMillis() + "-" + (100 + new Random().nextInt(900));
                    jdbcTemplate.update(
                        "INSERT INTO supplier_transactions (transaction_code, supplier_id, reference_code, type, entry_type, amount, payment_method, description, status, created_at) " +
                        "VALUES (?, ?, ?, 'FREE_STOCK_COMPENSATION', 'CREDIT', 0.00, 'FREE_STOCK_ALLOTMENT', ?, 'COMPLETED', NOW())",
                        txCode, supplierId, compCode,
                        "Bulk free stock compensation receipt: +" + supTotalQty + " cases (" + prodSummary + ") across " + supClaimIds.size() + " order(s) allotted by Superadmin (" + compCode + ") to depot stock (৳0.00)."
                    );
                } catch (Exception ignored) {}
            }

            return ResponseEntity.ok(Map.of(
                "success", true,
                "compensated_codes", compCodes,
                "total_compensated_cases", grandTotalQty,
                "claims_updated", rows.size()
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to allot bulk free stock: " + e.getMessage()));
        }
    }

    @GetMapping("/subroute-shops")
    public ResponseEntity<?> getSubrouteShops(
            @RequestParam(required = false) Long salesOfficerId,
            @RequestParam(required = false) String subRoute) {

        SalesOfficer so = null;
        if (salesOfficerId != null) {
            so = salesOfficerRepository.findById(salesOfficerId).orElse(null);
        }

        Long districtId = so != null ? so.getDistrictId() : null;
        String area = so != null && so.getAssignedArea() != null ? so.getAssignedArea().trim() : "";

        // 1. Gather all sub-routes strictly in this officer's assigned territory
        Set<String> subRoutes = new LinkedHashSet<>();
        if (!area.isEmpty()) {
            subRoutes.add(area + "-Circle North Route");
            subRoutes.add(area + "-Avenue South Route");
            subRoutes.add(area + "-Commercial Center Route");
            subRoutes.add(area + "-Retail Market Route");
        }
        if (districtId != null && !area.isEmpty()) {
            try {
                List<String> outletRoutes = jdbcTemplate.queryForList(
                        "SELECT DISTINCT sub_route FROM outlets WHERE district_id = ? AND (LOWER(TRIM(area)) = LOWER(TRIM(?)) OR LOWER(location_address) LIKE LOWER(?)) AND sub_route IS NOT NULL AND sub_route != ''",
                        String.class,
                        districtId, area, "%" + area + "%"
                );
                subRoutes.addAll(outletRoutes);
            } catch (Exception ignored) {}

            try {
                List<String> psrRoutes = jdbcTemplate.queryForList(
                        "SELECT DISTINCT sub_route FROM pre_sales_officers WHERE sales_officer_id = ? AND sub_route IS NOT NULL AND sub_route != ''",
                        String.class,
                        so.getId()
                );
                for (String pr : psrRoutes) {
                    if (pr != null) {
                        for (String part : pr.split(",")) {
                            String trimmed = part.trim();
                            if (!trimmed.isEmpty()) subRoutes.add(trimmed);
                        }
                    }
                }
            } catch (Exception ignored) {}
        } else if (!area.isEmpty()) {
            try {
                List<String> outletRoutes = jdbcTemplate.queryForList(
                        "SELECT DISTINCT sub_route FROM outlets WHERE (LOWER(TRIM(area)) = LOWER(TRIM(?)) OR LOWER(location_address) LIKE LOWER(?)) AND sub_route IS NOT NULL AND sub_route != ''",
                        String.class,
                        area, "%" + area + "%"
                );
                subRoutes.addAll(outletRoutes);
            } catch (Exception ignored) {}
        }

        // Ensure default sub-routes are assigned to Dhanmondi outlets if not set (strictly for Dhanmondi SO)
        if (districtId != null && districtId == 1L && "Dhanmondi".equalsIgnoreCase(area)) {
            try {
                jdbcTemplate.update("UPDATE outlets SET sub_route = 'Dhanmondi-Circle North Route' WHERE district_id = 1 AND sub_route IS NULL AND outlet_id IN (1, 2, 3, 4, 5)");
                jdbcTemplate.update("UPDATE outlets SET sub_route = 'Dhanmondi-Avenue South Route' WHERE district_id = 1 AND sub_route IS NULL AND outlet_id IN (6, 7, 8, 9, 10)");
                jdbcTemplate.update("UPDATE outlets SET sub_route = 'Dhanmondi-Commercial Center Route' WHERE district_id = 1 AND sub_route IS NULL AND outlet_id IN (11, 12, 13, 14, 15)");
            } catch (Exception ignored) {}
        }

        // 2. Fetch all shops in this territory/area - STRICTLY scoped to SO's district and area
        List<Map<String, Object>> allShops;
        if (districtId != null && !area.isEmpty()) {
            allShops = jdbcTemplate.queryForList(
                    "SELECT o.outlet_id, o.franchise_name, o.branch_name, o.outlet_name, o.location_address AS address, " +
                    "o.contact_phone AS phone_number, o.district_id, o.city, o.area, o.sub_route, o.assigned_psr_id, " +
                    "p.name AS assigned_psr_name, p.psr_code AS assigned_psr_code " +
                    "FROM outlets o LEFT JOIN pre_sales_officers p ON o.assigned_psr_id = p.id " +
                    "WHERE o.district_id = ? AND (LOWER(TRIM(o.area)) = LOWER(TRIM(?)) OR LOWER(o.location_address) LIKE LOWER(?)) " +
                    "ORDER BY o.outlet_id ASC",
                    districtId, area, "%" + area + "%"
            );
        } else if (!area.isEmpty()) {
            allShops = jdbcTemplate.queryForList(
                    "SELECT o.outlet_id, o.franchise_name, o.branch_name, o.outlet_name, o.location_address AS address, " +
                    "o.contact_phone AS phone_number, o.district_id, o.city, o.area, o.sub_route, o.assigned_psr_id, " +
                    "p.name AS assigned_psr_name, p.psr_code AS assigned_psr_code " +
                    "FROM outlets o LEFT JOIN pre_sales_officers p ON o.assigned_psr_id = p.id " +
                    "WHERE LOWER(TRIM(o.area)) = LOWER(TRIM(?)) OR LOWER(o.location_address) LIKE LOWER(?) " +
                    "ORDER BY o.outlet_id ASC",
                    area, "%" + area + "%"
            );
        } else {
            allShops = Collections.emptyList();
        }

        // 3. Normalize all shop keys to lowercase (for Oracle compatibility) and filter subroute shops
        List<Map<String, Object>> normalizedAllShops = new ArrayList<>();
        List<Map<String, Object>> subrouteShops = new ArrayList<>();
        for (Map<String, Object> shop : allShops) {
            Map<String, Object> norm = new LinkedHashMap<>();
            for (Map.Entry<String, Object> entry : shop.entrySet()) {
                norm.put(entry.getKey() != null ? entry.getKey().toLowerCase() : "", entry.getValue());
            }
            normalizedAllShops.add(norm);

            if (subRoute != null && !subRoute.trim().isEmpty()) {
                Object srObj = norm.get("sub_route");
                if (srObj != null && subRoute.equalsIgnoreCase(srObj.toString().trim())) {
                    subrouteShops.add(norm);
                }
            }
        }

        Map<String, Object> resp = new HashMap<>();
        resp.put("assigned_area", area);
        resp.put("district_id", districtId);
        resp.put("sub_routes", new ArrayList<>(subRoutes));
        resp.put("all_shops", normalizedAllShops);
        resp.put("subroute_shops", subrouteShops);
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/{id}/assign-subroutes")
    public ResponseEntity<?> assignMultipleSubRoutes(
            @PathVariable Long id,
            @RequestBody Map<String, Object> req) {
        try {
            PreSalesOfficer psr = psrRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Pre-Sales Officer with ID " + id + " not found."));

            List<String> selectedRoutes = new ArrayList<>();
            if (req.get("sub_routes") instanceof List<?>) {
                for (Object item : (List<?>) req.get("sub_routes")) {
                    if (item != null && !item.toString().trim().isEmpty()) {
                        String val = item.toString().trim();
                        if (!selectedRoutes.contains(val)) {
                            selectedRoutes.add(val);
                        }
                    }
                }
            } else if (req.get("sub_route") != null && !req.get("sub_route").toString().trim().isEmpty()) {
                for (String part : req.get("sub_route").toString().split(",")) {
                    String val = part.trim();
                    if (!val.isEmpty() && !selectedRoutes.contains(val)) {
                        selectedRoutes.add(val);
                    }
                }
            }

            String joinedRoutes = selectedRoutes.isEmpty() ? "" : String.join(", ", selectedRoutes);
            psr.setSubRoute(joinedRoutes);
            psr.setUpdatedAt(LocalDateTime.now());
            psrRepository.save(psr);

            // Sync outlets on assigned sub-routes: clear old outlets no longer in selectedRoutes, assign unassigned outlets in selectedRoutes
            if (selectedRoutes.isEmpty()) {
                jdbcTemplate.update("UPDATE outlets SET assigned_psr_id = NULL WHERE assigned_psr_id = ?", psr.getId());
            } else {
                String placeholders = String.join(",", Collections.nCopies(selectedRoutes.size(), "LOWER(?)"));
                List<Object> clearParams = new ArrayList<>();
                clearParams.add(psr.getId());
                clearParams.addAll(selectedRoutes);
                jdbcTemplate.update(
                    "UPDATE outlets SET assigned_psr_id = NULL WHERE assigned_psr_id = ? AND LOWER(TRIM(COALESCE(sub_route, ''))) NOT IN (" + placeholders + ")",
                    clearParams.toArray()
                );

                List<Object> assignParams = new ArrayList<>();
                assignParams.add(psr.getId());
                assignParams.addAll(selectedRoutes);
                jdbcTemplate.update(
                    "UPDATE outlets SET assigned_psr_id = ? WHERE assigned_psr_id IS NULL AND LOWER(TRIM(COALESCE(sub_route, ''))) IN (" + placeholders + ")",
                    assignParams.toArray()
                );
            }

            List<Map<String, Object>> updatedOutlets = getOutletsForPsr(psr);
            return ResponseEntity.ok(Map.of(
                "success", true,
                "psr_id", psr.getId(),
                "sub_route", joinedRoutes,
                "sub_routes", selectedRoutes,
                "outlet_count", updatedOutlets.size()
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to assign sub-routes: " + e.getMessage()));
        }
    }

    /**
     * Sales Officer action: Allot shops under a sub-route to a PSR and set target (fixed cases + product SKU in ounces).
     */
    @PostMapping("/{id}/allot-outlets-target")
    public ResponseEntity<?> allotOutletsAndTarget(
            @PathVariable Long id,
            @RequestBody Map<String, Object> req) {
        try {
            PreSalesOfficer psr = psrRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Pre-Sales Officer with ID " + id + " not found."));

            String subRoute = req.get("sub_route") != null ? req.get("sub_route").toString().trim() : psr.getSubRoute();
            if (subRoute != null && !subRoute.isEmpty()) {
                psr.setSubRoute(subRoute);
            }

            if (req.containsKey("targets") && req.get("targets") instanceof List<?>) {
                try {
                    List<?> rawTargets = (List<?>) req.get("targets");
                    String tJson = objectMapper.writeValueAsString(rawTargets);
                    psr.setTargetsJson(tJson);

                    int totalTargetCases = 0;
                    StringBuilder skuDescBuilder = new StringBuilder();
                    for (Object obj : rawTargets) {
                        if (obj instanceof Map<?, ?>) {
                            Map<?, ?> m = (Map<?, ?>) obj;
                            if (m.containsKey("target_cases") && m.get("target_cases") != null) {
                                try {
                                    totalTargetCases += Integer.parseInt(m.get("target_cases").toString());
                                } catch (Exception ignored) {}
                            }
                            String bName = m.get("brand") != null ? m.get("brand").toString() : (m.get("product_name") != null ? m.get("product_name").toString() : "");
                            Object tCases = m.get("target_cases");
                            if (!bName.isEmpty()) {
                                if (skuDescBuilder.length() > 0) skuDescBuilder.append(", ");
                                skuDescBuilder.append(bName).append(" (").append(tCases).append(" cs)");
                            }
                        }
                    }
                    if (totalTargetCases > 0) {
                        psr.setTargetCases(totalTargetCases);
                    }
                    if (skuDescBuilder.length() > 0) {
                        String summary = skuDescBuilder.toString();
                        if (summary.length() > 140) summary = summary.substring(0, 137) + "...";
                        psr.setTargetSkuOunces(summary);
                    }
                } catch (Exception ignored) {}
            } else if (req.containsKey("targets_json") && req.get("targets_json") != null) {
                psr.setTargetsJson(req.get("targets_json").toString());
            }

            if (req.containsKey("target_cases") && (psr.getTargetCases() == null || psr.getTargetCases() <= 0)) {
                try {
                    int cases = Integer.parseInt(req.get("target_cases").toString());
                    psr.setTargetCases(cases);
                } catch (Exception ignored) {}
            }
            if (req.containsKey("target_sku_ounces") && req.get("target_sku_ounces") != null && psr.getTargetSkuOunces() == null) {
                psr.setTargetSkuOunces(req.get("target_sku_ounces").toString().trim());
            }
            if (req.containsKey("target_product_id") && req.get("target_product_id") != null && !req.get("target_product_id").toString().isEmpty()) {
                try {
                    psr.setTargetProductId(Long.parseLong(req.get("target_product_id").toString()));
                } catch (Exception ignored) {}
            }
            if (req.containsKey("target_notes") && req.get("target_notes") != null) {
                psr.setTargetNotes(req.get("target_notes").toString().trim());
            }

            // Optional: SO allots/updates the PSR's individual Supplier
            if (req.containsKey("supplier_id") && req.get("supplier_id") != null && !req.get("supplier_id").toString().trim().isEmpty()) {
                try {
                    Long newSupId = Long.parseLong(req.get("supplier_id").toString().trim());
                    psr.setSupplierId(newSupId);
                    supplierProfileRepository.findById(newSupId).ifPresent(sp -> psr.setSupplierName(sp.getBusinessName()));
                } catch (Exception ignored) {}
            }

            psr.setUpdatedAt(LocalDateTime.now());
            psrRepository.save(psr);

            // Process outlet allotments (automatically include all shops on the assigned sub_route)
            List<Long> outletIds = new ArrayList<>();
            if (req.containsKey("outlet_ids") && req.get("outlet_ids") instanceof List<?>) {
                List<?> rawList = (List<?>) req.get("outlet_ids");
                for (Object item : rawList) {
                    if (item != null) {
                        try {
                            outletIds.add(Long.parseLong(item.toString()));
                        } catch (Exception ignored) {}
                    }
                }
            }
            if (outletIds.isEmpty() && subRoute != null && !subRoute.isEmpty() && !"General Sub-Route".equalsIgnoreCase(subRoute)) {
                List<Map<String, Object>> routeShops = jdbcTemplate.queryForList(
                    "SELECT outlet_id FROM outlets WHERE LOWER(TRIM(COALESCE(sub_route, ''))) = LOWER(?) AND (assigned_psr_id IS NULL OR assigned_psr_id = ?)",
                    subRoute, psr.getId()
                );
                for (Map<String, Object> rs : routeShops) {
                    if (rs.get("outlet_id") != null) {
                        outletIds.add(Long.parseLong(rs.get("outlet_id").toString()));
                    }
                }
            }

            // Enforce fixed PSR-outlet exclusivity: an outlet already assigned to another PSR cannot be reassigned
            if (!outletIds.isEmpty()) {
                String inSqlCheck = outletIds.stream().map(String::valueOf).collect(Collectors.joining(","));
                List<Map<String, Object>> lockedRows = jdbcTemplate.queryForList(
                        "SELECT o.outlet_id, COALESCE(o.outlet_name, o.branch_name, 'Outlet #' || o.outlet_id) AS outlet_name, " +
                        "o.assigned_psr_id, p.name AS psr_name, p.psr_code " +
                        "FROM outlets o INNER JOIN pre_sales_officers p ON o.assigned_psr_id = p.id " +
                        "WHERE o.outlet_id IN (" + inSqlCheck + ") AND o.assigned_psr_id IS NOT NULL AND o.assigned_psr_id <> ?",
                        psr.getId()
                );
                if (!lockedRows.isEmpty()) {
                    Map<String, Object> first = lockedRows.get(0);
                    String outName = String.valueOf(first.get("outlet_name"));
                    String ownerName = first.get("psr_name") != null ? first.get("psr_name").toString() : ("PSR #" + first.get("assigned_psr_id"));
                    String ownerCode = first.get("psr_code") != null ? " (" + first.get("psr_code") + ")" : "";
                    return ResponseEntity.status(HttpStatus.CONFLICT).body(ApiResponse.fail(
                            "Outlet \"" + outName + "\" is already fixed to " + ownerName + ownerCode + " and cannot be assigned to another PSR."
                    ));
                }
            }

            // Update outlets
            if (outletIds.isEmpty()) {
                jdbcTemplate.update(
                        "UPDATE outlets SET assigned_psr_id = NULL WHERE assigned_psr_id = ?",
                        psr.getId()
                );
            } else {
                String inSql = outletIds.stream().map(String::valueOf).collect(Collectors.joining(","));
                jdbcTemplate.update(
                        "UPDATE outlets SET assigned_psr_id = NULL WHERE assigned_psr_id = ? AND outlet_id NOT IN (" + inSql + ")",
                        psr.getId()
                );
                for (Long outId : outletIds) {
                    jdbcTemplate.update(
                            "UPDATE outlets SET assigned_psr_id = ?, sub_route = ?, updated_date = CURRENT_TIMESTAMP WHERE outlet_id = ?",
                            psr.getId(), subRoute, outId
                    );
                }
            }

            // Send notification to PSR
            try {
                SalesOfficer so = salesOfficerRepository.findById(psr.getSalesOfficerId()).orElse(null);
                AppNotification notif = new AppNotification();
                notif.setRecipientRole("PRE_SALES_OFFICER");
                notif.setRecipientUserId(psr.getUserId() != null ? psr.getUserId() : psr.getId());
                notif.setReferenceId(psr.getId());
                notif.setTitle("Route Allotment & Target Assigned");
                notif.setMessage("Sales Officer has allotted " + outletIds.size() + " shop(s) along sub-route '" +
                        subRoute + "'. Target: " + psr.getTargetCases() + " cases of " +
                        (psr.getTargetSkuOunces() != null ? psr.getTargetSkuOunces() : "Assigned SKU") + ".");
                notif.setType("PSR_TARGET_ALLOTTED");
                notif.setReferenceCode("TGT-" + psr.getPsrCode());
                notificationRepository.save(notif);
            } catch (Exception ignored) {}

            enrichPsrs(List.of(psr));
            List<Map<String, Object>> updatedOutlets = getOutletsForPsr(psr);

            Map<String, Object> resp = new HashMap<>();
            resp.put("success", true);
            resp.put("message", "Successfully allotted " + outletIds.size() + " shops and set target of " + psr.getTargetCases() + " cases to " + psr.getName() + ".");
            resp.put("psr", psr);
            resp.put("outlets", updatedOutlets);

            return ResponseEntity.ok(resp);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to allot outlets and target: " + e.getMessage()));
        }
    }
}
