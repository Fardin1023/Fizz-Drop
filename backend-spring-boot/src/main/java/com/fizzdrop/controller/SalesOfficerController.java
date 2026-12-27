package com.fizzdrop.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fizzdrop.dto.ApiResponse;
import com.fizzdrop.entity.*;
import com.fizzdrop.repository.*;
import jakarta.annotation.PostConstruct;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@CrossOrigin(origins = "*")
public class SalesOfficerController {

    private final SalesOfficerRepository salesOfficerRepository;
    private final SupplierProfileRepository supplierProfileRepository;
    private final OutletRepository outletRepository;
    private final DistrictRepository districtRepository;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final ShopInventoryRepository shopInventoryRepository;
    private final DistrictInventoryRepository districtInventoryRepository;
    private final DistrictProductPricingRepository districtProductPricingRepository;
    private final TradeOfferRepository tradeOfferRepository;
    private final FreeStockRepository freeStockRepository;
    private final FreeStockTransactionRepository transactionRepository;
    private final PreSalesOfficerRepository psrRepository;
    private final AreaSalesManagerRepository asmRepository;
    private final PsrAllocationRequestRepository psrAllocationRequestRepository;
    private final JdbcTemplate jdbcTemplate;
    private final AppNotificationRepository notificationRepository;
    private final com.fizzdrop.service.IncrementalIdService incrementalIdService;
    private final SoSupplierBudgetRepository soSupplierBudgetRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public SalesOfficerController(SalesOfficerRepository salesOfficerRepository,
                                  SupplierProfileRepository supplierProfileRepository,
                                  OutletRepository outletRepository,
                                  DistrictRepository districtRepository,
                                  UserRepository userRepository,
                                  ProductRepository productRepository,
                                  ShopInventoryRepository shopInventoryRepository,
                                  DistrictInventoryRepository districtInventoryRepository,
                                  DistrictProductPricingRepository districtProductPricingRepository,
                                  TradeOfferRepository tradeOfferRepository,
                                  FreeStockRepository freeStockRepository,
                                  FreeStockTransactionRepository transactionRepository,
                                  PreSalesOfficerRepository psrRepository,
                                  AreaSalesManagerRepository asmRepository,
                                  PsrAllocationRequestRepository psrAllocationRequestRepository,
                                  JdbcTemplate jdbcTemplate,
                                  AppNotificationRepository notificationRepository,
                                  com.fizzdrop.service.IncrementalIdService incrementalIdService,
                                  SoSupplierBudgetRepository soSupplierBudgetRepository) {
        this.notificationRepository = notificationRepository;
        this.soSupplierBudgetRepository = soSupplierBudgetRepository;
        this.salesOfficerRepository = salesOfficerRepository;
        this.supplierProfileRepository = supplierProfileRepository;
        this.outletRepository = outletRepository;
        this.districtRepository = districtRepository;
        this.userRepository = userRepository;
        this.productRepository = productRepository;
        this.shopInventoryRepository = shopInventoryRepository;
        this.districtInventoryRepository = districtInventoryRepository;
        this.districtProductPricingRepository = districtProductPricingRepository;
        this.tradeOfferRepository = tradeOfferRepository;
        this.freeStockRepository = freeStockRepository;
        this.transactionRepository = transactionRepository;
        this.psrRepository = psrRepository;
        this.asmRepository = asmRepository;
        this.psrAllocationRequestRepository = psrAllocationRequestRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.incrementalIdService = incrementalIdService;
    }

    @PostConstruct
    public void initDatabaseTablesAndColumns() {
        try {
            boolean isOracle = com.fizzdrop.config.DatabaseConfig.activeDbEngine != null && com.fizzdrop.config.DatabaseConfig.activeDbEngine.toLowerCase().contains("oracle");
            if (!isOracle) {
                jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS psr_allocation_requests (" +
                    "id BIGINT AUTO_INCREMENT PRIMARY KEY, " +
                    "request_code VARCHAR(60) NOT NULL UNIQUE, " +
                    "sales_officer_id BIGINT NOT NULL, " +
                    "sales_officer_name VARCHAR(150) NOT NULL, " +
                    "sales_officer_code VARCHAR(60) NULL, " +
                    "district_id BIGINT NULL, " +
                    "district_name VARCHAR(100) NULL, " +
                    "city VARCHAR(100) NULL, " +
                    "assigned_area VARCHAR(150) NULL, " +
                    "sub_route VARCHAR(255) NOT NULL, " +
                    "vacated_psr_id BIGINT NULL, " +
                    "vacated_psr_name VARCHAR(150) NULL, " +
                    "asm_id BIGINT NULL, " +
                    "asm_name VARCHAR(150) NULL, " +
                    "urgency VARCHAR(30) NOT NULL DEFAULT 'NORMAL', " +
                    "so_notes TEXT NULL, " +
                    "asm_notes TEXT NULL, " +
                    "status VARCHAR(30) NOT NULL DEFAULT 'PENDING', " +
                    "allocated_psr_id BIGINT NULL, " +
                    "allocated_psr_name VARCHAR(150) NULL, " +
                    "created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
                    "updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
                    "INDEX idx_psr_req_so (sales_officer_id), " +
                    "INDEX idx_psr_req_asm (asm_id), " +
                    "INDEX idx_psr_req_status (status)" +
                    ")"
                );
            }
        } catch (Exception e) {
            System.err.println("[SalesOfficerController] Table init note: " + e.getMessage());
        }
    }

    /**
     * Get all sales officers, optionally filtered by supplierId or status
     */
    @GetMapping("/api/v1/sales-officers")
    public ResponseEntity<List<SalesOfficer>> getAllSalesOfficers(
            @RequestParam(required = false) Long supplierId,
            @RequestParam(required = false) String status) {

        List<SalesOfficer> list;
        if (supplierId != null && status != null) {
            list = salesOfficerRepository.findBySupplierIdAndStatus(supplierId, status);
        } else if (supplierId != null) {
            list = salesOfficerRepository.findBySupplierId(supplierId);
        } else if (status != null) {
            list = salesOfficerRepository.findByStatus(status);
        } else {
            list = salesOfficerRepository.findAll();
        }

        enrichSalesOfficers(list);
        return ResponseEntity.ok(list);
    }

    /**
     * Get single sales officer by ID
     */
    @GetMapping("/api/v1/sales-officers/{id}")
    public ResponseEntity<?> getSalesOfficerById(@PathVariable Long id) {
        Optional<SalesOfficer> opt = salesOfficerRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.fail("Sales Officer not found with ID: " + id));
        }
        SalesOfficer so = opt.get();
        enrichSalesOfficers(Collections.singletonList(so));
        return ResponseEntity.ok(so);
    }

    /**
     * Supplier portal endpoint: Get sales officers assigned to calling supplier
     */
    @GetMapping("/api/v1/supplier/sales-officers")
    public ResponseEntity<?> getSupplierSalesOfficers(
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) Long supplierId) {

        SupplierProfile profile = resolveSupplierProfile(userId, supplierId);
        if (profile == null) {
            return ResponseEntity.ok(Collections.emptyList());
        }

        final Long currentProfId = profile.getId();
        List<SalesOfficer> list = salesOfficerRepository.findAll().stream()
                .filter(so -> (so.getSupplierId() != null && so.getSupplierId().equals(currentProfId))
                        || (so.getAllocatedSupplierIds() != null && Arrays.asList(so.getAllocatedSupplierIds().split(",")).contains(String.valueOf(currentProfId))))
                .collect(Collectors.toList());
        enrichSalesOfficers(list);

        Map<String, Object> response = new HashMap<>();
        response.put("supplier_id", profile.getId());
        response.put("business_name", profile.getBusinessName());
        response.put("sales_officers", list);
        response.put("total_officers", list.size());
        response.put("allocated_areas", profile.getAllocatedAreas());

        return ResponseEntity.ok(response);
    }

    /**
     * Superadmin provisions a new Sales Officer account & credentials
     */
    @PostMapping("/api/v1/sales-officers")
    public ResponseEntity<?> createSalesOfficer(@RequestBody Map<String, Object> payload) {
        try {
            String name = (String) payload.get("name");
            String phone = (String) payload.get("phone");
            String email = (String) payload.get("email");
            String password = (String) payload.get("password");
            if (password == null || password.trim().isEmpty()) {
                password = "Officer123!";
            }
            String city = (String) payload.get("city");
            String assignedArea = (String) payload.get("assigned_area");
            if (assignedArea == null) assignedArea = (String) payload.get("assignedArea");
            if (assignedArea == null) assignedArea = (String) payload.get("area");
            String status = (String) payload.getOrDefault("status", "ACTIVE");

            Object supIdObj = payload.get("supplier_id");
            if (supIdObj == null) supIdObj = payload.get("supplierId");
            Long supplierId = null;
            if (supIdObj != null && !supIdObj.toString().trim().isEmpty()) {
                try {
                    supplierId = Long.parseLong(supIdObj.toString().trim());
                } catch (Exception ignored) {}
            }

            if (name == null || name.trim().isEmpty()) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Sales Officer name is required"));
            }
            if (phone == null || phone.trim().isEmpty()) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Sales Officer phone number is required"));
            }
            if (assignedArea == null || assignedArea.trim().isEmpty()) {
                assignedArea = "Central Territory";
            }

            SupplierProfile supplier = supplierId != null
                    ? supplierProfileRepository.findById(supplierId).orElse(null)
                    : null;

            // Verify assignedArea is within the supplier's allocated areas if supplier is provided
            if (city == null || city.trim().isEmpty()) {
                city = (supplier != null && supplier.getDivisionName() != null) ? supplier.getDivisionName() : "Dhaka";
            }

            if (supplier != null) {
                validateAreaAllotment(supplier, city, assignedArea);
            }

            // Generate unique incremental officer code (SO-2001..)
            String officerCode = (String) payload.get("officer_code");
            if (officerCode == null || officerCode.trim().isEmpty()) {
                officerCode = incrementalIdService.getNextSoCode();
            }

            Long districtId = supplier != null ? supplier.getPrimaryDistrictId() : null;
            if (payload.get("district_id") != null) {
                districtId = Long.parseLong(payload.get("district_id").toString());
            } else if (city != null) {
                for (District d : districtRepository.findAll()) {
                    if (isSameDistrict(d.getName(), city)) {
                        districtId = d.getId();
                        break;
                    }
                }
            }

            // Provision User Account for Sales Officer Login
            String finalEmail = (email != null && !email.trim().isEmpty())
                    ? email.trim().toLowerCase()
                    : (officerCode.toLowerCase() + "@fizzdrop.com");

            Long linkedUserId = null;
            Optional<User> existingUser = userRepository.findByEmail(finalEmail);
            if (existingUser.isPresent()) {
                User u = existingUser.get();
                u.setPasswordHash(password);
                u.setRoleId(6L); // Role 6 = SalesOfficer
                userRepository.save(u);
                linkedUserId = u.getUserId();
            } else {
                User newUser = new User(6L, null, finalEmail, password);
                User savedUser = userRepository.save(newUser);
                linkedUserId = savedUser.getUserId();
            }

            SalesOfficer so = new SalesOfficer(
                    officerCode,
                    name.trim(),
                    finalEmail,
                    phone.trim(),
                    supplierId,
                    districtId,
                    city.trim(),
                    assignedArea.trim()
            );
            so.setUserId(linkedUserId);
            so.setPasswordHash(password);
            so.setStatus(status != null ? status : "ACTIVE");

            if (payload.get("monthly_target") != null || payload.get("monthlyTarget") != null) {
                Object tgt = payload.get("monthly_target") != null ? payload.get("monthly_target") : payload.get("monthlyTarget");
                try {
                    so.setMonthlyTarget(new BigDecimal(tgt.toString()));
                } catch (Exception ignored) {}
            }

            if (payload.get("notes") != null) {
                so.setNotes(payload.get("notes").toString());
            }

            if (payload.get("allocated_supplier_ids") != null || payload.get("allocatedSupplierIds") != null) {
                Object alloc = payload.get("allocated_supplier_ids") != null ? payload.get("allocated_supplier_ids") : payload.get("allocatedSupplierIds");
                if (alloc != null) so.setAllocatedSupplierIds(alloc.toString().trim());
            } else if (supplierId != null) {
                so.setAllocatedSupplierIds(String.valueOf(supplierId));
            }

            SalesOfficer saved = salesOfficerRepository.save(so);
            enrichSalesOfficers(Collections.singletonList(saved));
            return ResponseEntity.status(HttpStatus.CREATED).body(saved);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail(e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(ApiResponse.fail("Failed to create Sales Officer: " + e.getMessage()));
        }
    }

    /**
     * Superadmin updates / reassigns an existing Sales Officer
     */
    @PutMapping("/api/v1/sales-officers/{id}")
    public ResponseEntity<?> updateSalesOfficer(@PathVariable Long id, @RequestBody Map<String, Object> payload) {
        try {
            SalesOfficer so = salesOfficerRepository.findById(id).orElse(null);
            if (so == null) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(ApiResponse.fail("Sales Officer not found with ID: " + id));
            }

            if (payload.containsKey("name")) so.setName(payload.get("name").toString().trim());
            if (payload.containsKey("phone")) so.setPhone(payload.get("phone").toString().trim());
            if (payload.containsKey("email")) {
                String newEmail = payload.get("email").toString().trim().toLowerCase();
                so.setEmail(newEmail);
                if (so.getUserId() != null) {
                    userRepository.findById(so.getUserId()).ifPresent(u -> {
                        u.setEmail(newEmail);
                        userRepository.save(u);
                    });
                }
            }
            if (payload.containsKey("password") && payload.get("password") != null && !payload.get("password").toString().isEmpty()) {
                String newPass = payload.get("password").toString();
                so.setPasswordHash(newPass);
                if (so.getUserId() != null) {
                    userRepository.findById(so.getUserId()).ifPresent(u -> {
                        u.setPasswordHash(newPass);
                        userRepository.save(u);
                    });
                }
            }
            if (payload.containsKey("status")) so.setStatus(payload.get("status").toString().trim());
            if (payload.containsKey("notes")) so.setNotes(payload.get("notes") != null ? payload.get("notes").toString() : null);
            if (payload.containsKey("monthly_target") || payload.containsKey("monthlyTarget")) {
                Object tgt = payload.get("monthly_target") != null ? payload.get("monthly_target") : payload.get("monthlyTarget");
                if (tgt != null) {
                    try {
                        so.setMonthlyTarget(new BigDecimal(tgt.toString()));
                    } catch (Exception ignored) {}
                }
            }

            // If reassigning supplier or area
            if (payload.containsKey("supplier_id") || payload.containsKey("supplierId") || payload.containsKey("assigned_area")) {
                Long supId = so.getSupplierId();
                Object supObj = payload.get("supplier_id") != null ? payload.get("supplier_id") : payload.get("supplierId");
                if (supObj != null) supId = Long.parseLong(supObj.toString());

                SupplierProfile supplier = supplierProfileRepository.findById(supId).orElse(null);
                if (supplier == null) {
                    return ResponseEntity.badRequest().body(ApiResponse.fail("Supplier not found with ID: " + supId));
                }

                String city = payload.containsKey("city") ? payload.get("city").toString().trim() : so.getCity();
                String area = payload.containsKey("assigned_area") ? payload.get("assigned_area").toString().trim() : so.getAssignedArea();

                validateAreaAllotment(supplier, city, area);

                so.setSupplierId(supId);
                so.setCity(city);
                so.setAssignedArea(area);
                Long resolvedDistrictId = supplier.getPrimaryDistrictId();
                if (city != null) {
                    for (District d : districtRepository.findAll()) {
                        if (isSameDistrict(d.getName(), city)) {
                            resolvedDistrictId = d.getId();
                            break;
                        }
                    }
                }
                so.setDistrictId(resolvedDistrictId);
            }

            if (payload.containsKey("allocated_supplier_ids") || payload.containsKey("allocatedSupplierIds")) {
                Object alloc = payload.get("allocated_supplier_ids") != null ? payload.get("allocated_supplier_ids") : payload.get("allocatedSupplierIds");
                if (alloc != null) so.setAllocatedSupplierIds(alloc.toString().trim());
            }

            SalesOfficer updated = salesOfficerRepository.save(so);
            enrichSalesOfficers(Collections.singletonList(updated));
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail(e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(ApiResponse.fail("Failed to update Sales Officer: " + e.getMessage()));
        }
    }

    private String normalizeDistrictKey(String str) {
        if (str == null) return "";
        String s = str.trim().toLowerCase().replaceAll("[^a-z0-9]", "");
        if (s.contains("cumilla") || s.contains("comilla") || s.contains("com")) return "cumilla";
        if (s.contains("chattogram") || s.contains("chittagong") || s.contains("ctg")) return "chittagong";
        if (s.contains("barishal") || s.contains("barisal") || s.contains("bar")) return "barishal";
        if (s.contains("jashore") || s.contains("jessore") || s.contains("jas")) return "jashore";
        if (s.contains("bogura") || s.contains("bogra") || s.contains("bog")) return "bogura";
        if (s.contains("coxsbazar") || s.contains("coxbazar") || s.contains("cox")) return "coxsbazar";
        if (s.contains("bbaria") || s.contains("brahmanbaria")) return "brahmanbaria";
        return s;
    }

    private boolean isSameDistrict(String dist1, String dist2) {
        if (dist1 == null || dist2 == null) return false;
        String s1 = dist1.trim().toLowerCase();
        String s2 = dist2.trim().toLowerCase();
        if (s1.equals(s2)) return true;
        String k1 = normalizeDistrictKey(dist1);
        String k2 = normalizeDistrictKey(dist2);
        if (!k1.isEmpty() && k1.equals(k2)) return true;
        return false;
    }

    /**
     * Delete or deactivate a Sales Officer
     */
    @DeleteMapping("/api/v1/sales-officers/{id}")
    public ResponseEntity<?> deleteSalesOfficer(@PathVariable Long id) {
        Optional<SalesOfficer> opt = salesOfficerRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.fail("Sales Officer not found with ID: " + id));
        }
        SalesOfficer so = opt.get();
        if (so.getUserId() != null) {
            userRepository.deleteById(so.getUserId());
        }
        salesOfficerRepository.delete(so);
        return ResponseEntity.ok(ApiResponse.ok("Sales Officer deleted successfully."));
    }

    /**
     * Sales Officer Dedicated Portal Dashboard Data
     */
    @GetMapping("/api/v1/sales-officer/dashboard")
    public ResponseEntity<?> getSalesOfficerDashboard(
            @RequestParam(required = false) Long officerId,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) String email,
            @RequestParam(required = false) Long supplierId) {

        SalesOfficer officer = null;
        if (officerId != null) {
            officer = salesOfficerRepository.findById(officerId).orElse(null);
        } else if (userId != null) {
            officer = salesOfficerRepository.findByUserId(userId).orElse(null);
        } else if (email != null && !email.isEmpty()) {
            officer = salesOfficerRepository.findByEmailIgnoreCase(email).orElse(null);
        }

        // Fallback to first active officer if testing
        if (officer == null) {
            List<SalesOfficer> all = salesOfficerRepository.findAll();
            if (!all.isEmpty()) officer = all.get(0);
        }

        if (officer == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.fail("No Sales Officer profile found"));
        }

        enrichSalesOfficers(Collections.singletonList(officer));

        // Available Suppliers
        List<SupplierProfile> allSuppliers = supplierProfileRepository.findAll();
        SupplierProfile supplier = null;
        if (supplierId != null) {
            supplier = supplierProfileRepository.findById(supplierId).orElse(null);
        }
        if (supplier == null && officer.getSupplierId() != null) {
            supplier = supplierProfileRepository.findById(officer.getSupplierId()).orElse(null);
        }
        if (supplier == null && !allSuppliers.isEmpty()) {
            supplier = allSuppliers.get(0);
        }
        Long activeSupplierId = supplier != null ? supplier.getId() : 1L;

        // Purchased stock quantities specific to this particular chosen supplier
        List<Map<String, Object>> supplierPurchasedStocks = new ArrayList<>();
        int supplierTotalCasesPurchased = 0;
        try {
            supplierPurchasedStocks = jdbcTemplate.queryForList(
                "SELECT product_id, product_name, COALESCE(SUM(quantity), 0) as purchased_cases, COALESCE(SUM(total_amount), 0) as total_spent " +
                "FROM outlet_requisitions " +
                "WHERE sales_officer_id = ? AND (supplier_id = ? OR (supplier_id IS NULL AND ? = 1)) " +
                "AND requisition_code LIKE 'SO-REQ-%' AND status IN ('DISPATCHED', 'COMPLETED') " +
                "GROUP BY product_id, product_name",
                officer.getId(), activeSupplierId, activeSupplierId
            );
            for (Map<String, Object> sp : supplierPurchasedStocks) {
                if (sp.get("purchased_cases") != null) {
                    supplierTotalCasesPurchased += ((Number) sp.get("purchased_cases")).intValue();
                }
            }
        } catch (Exception ignored) {}

        // PSRs affiliated with this selected supplier
        List<Map<String, Object>> supplierPsrs = new ArrayList<>();
        try {
            supplierPsrs = jdbcTemplate.queryForList(
                "SELECT id, psr_code, name, phone, email, sub_route, assigned_area, status, target_cases, target_sku_ounces, supplier_id, supplier_name " +
                "FROM pre_sales_officers " +
                "WHERE sales_officer_id = ? AND (supplier_id = ? OR (supplier_id IS NULL AND ? = 1))",
                officer.getId(), activeSupplierId, activeSupplierId
            );
        } catch (Exception ignored) {}

        // Retail Outlets in this Sales Officer's Area - targeted indexed query
        Long districtId = officer.getDistrictId() != null ? officer.getDistrictId() : 1L;
        String targetArea = officer.getAssignedArea() != null ? officer.getAssignedArea().trim() : "";

        List<Map<String, Object>> territoryOutlets = jdbcTemplate.queryForList(
                "SELECT o.outlet_id, o.outlet_name, o.franchise_name, o.branch_name, o.location_address, " +
                "o.city, o.area, o.contact_phone, o.status, COALESCE(SUM(si.stock_quantity), 0) AS total_shelf_stock " +
                "FROM outlets o " +
                "LEFT JOIN shop_inventory si ON o.outlet_id = si.branch_id " +
                "WHERE o.district_id = ? OR LOWER(o.area) LIKE LOWER(?) " +
                "GROUP BY o.outlet_id, o.outlet_name, o.franchise_name, o.branch_name, o.location_address, o.city, o.area, o.contact_phone, o.status " +
                "ORDER BY o.outlet_id ASC",
                districtId, "%" + targetArea + "%"
        );

        // Available Products with Prices & Wholesale Buffer from District Inventory
        List<Product> products = productRepository.findAll();
        List<Map<String, Object>> productCatalog = new ArrayList<>();

        Map<Long, Integer> depotStockMap = districtInventoryRepository.findByDistrictId(districtId).stream()
                .collect(Collectors.toMap(DistrictInventory::getProductId, DistrictInventory::getCurrentStock, (a, b) -> a));

        // Supplier's live depot stock: what this supplier purchased from Superadmin minus what they sold/dispatched
        Map<Long, Integer> supplierPurchasedFromSuperadmin = new HashMap<>();
        try {
            List<Map<String, Object>> saOrders = jdbcTemplate.queryForList(
                "SELECT sri.product_id, " +
                "COALESCE(SUM(CASE WHEN sri.approved_quantity > 0 THEN sri.approved_quantity ELSE sri.requested_quantity END), 0) AS total_cases " +
                "FROM stock_requisition_items sri " +
                "JOIN stock_requisitions sr ON sri.requisition_id = sr.id " +
                "WHERE sr.supplier_id = ? AND sr.status IN ('APPROVED', 'COMPLETED', 'DISPATCHED') " +
                "GROUP BY sri.product_id",
                activeSupplierId
            );
            for (Map<String, Object> row : saOrders) {
                Long pid = ((Number) row.get("product_id")).longValue();
                int cases = ((Number) row.get("total_cases")).intValue();
                supplierPurchasedFromSuperadmin.put(pid, cases);
            }
        } catch (Exception ex) {
            System.err.println("[SalesOfficerController] Failed to query superadmin purchased stock: " + ex.getMessage());
        }

        Map<Long, Integer> supplierSoldMap = new HashMap<>();
        try {
            String supIdWildcard = "%" + activeSupplierId + "%";
            List<Map<String, Object>> soldRows = jdbcTemplate.queryForList(
                "SELECT r.product_id, COALESCE(SUM(r.quantity), 0) as qty " +
                "FROM outlet_requisitions r " +
                "WHERE (r.supplier_id = ? OR (r.supplier_id IS NULL AND r.sales_officer_id IN (" +
                "    SELECT so.id FROM sales_officers so WHERE so.supplier_id = ? OR so.allocated_supplier_ids LIKE ?" +
                "))) AND r.status IN ('DISPATCHED', 'FULFILLED', 'DELIVERED', 'COMPLETED') " +
                "GROUP BY r.product_id",
                activeSupplierId, activeSupplierId, supIdWildcard
            );
            for (Map<String, Object> row : soldRows) {
                Long pid = ((Number) row.get("product_id")).longValue();
                int q = ((Number) row.get("qty")).intValue();
                supplierSoldMap.put(pid, q);
            }
        } catch (Exception ex) {
            System.err.println("[SalesOfficerController] Failed to query supplier sold requisitions: " + ex.getMessage());
        }

        Map<Long, Integer> soInvMap = new HashMap<>();
        try {
            jdbcTemplate.query(
                "SELECT product_id, current_stock FROM sales_officer_inventory WHERE sales_officer_id = ?",
                (rs) -> {
                    soInvMap.put(rs.getLong("product_id"), rs.getInt("current_stock"));
                },
                officer.getId()
            );
        } catch (Exception ignored) {}

        Map<Long, Integer> purchasedMap = new HashMap<>();
        try {
            jdbcTemplate.query(
                "SELECT product_id, COALESCE(SUM(quantity), 0) as qty FROM outlet_requisitions WHERE sales_officer_id = ? AND requisition_code LIKE 'SO-REQ-%' AND status IN ('DISPATCHED', 'COMPLETED') GROUP BY product_id",
                (rs) -> {
                    purchasedMap.put(rs.getLong("product_id"), rs.getInt("qty"));
                },
                officer.getId()
            );
        } catch (Exception ignored) {}

        Map<Long, Integer> distributedMap = new HashMap<>();
        try {
            jdbcTemplate.query(
                "SELECT product_id, COALESCE(SUM(quantity), 0) as qty FROM outlet_requisitions WHERE sales_officer_id = ? AND requisition_code NOT LIKE 'SO-REQ-%' AND status = 'COMPLETED' GROUP BY product_id",
                (rs) -> {
                    distributedMap.put(rs.getLong("product_id"), rs.getInt("qty"));
                },
                officer.getId()
            );
        } catch (Exception ignored) {}

        Map<Long, DistrictProductPricing> pricingMap = new HashMap<>();
        try {
            districtProductPricingRepository.findByDistrictId(districtId).forEach(dp -> pricingMap.put(dp.getProductId(), dp));
        } catch (Exception ignored) {}

        for (Product p : products) {
            Map<String, Object> pm = new HashMap<>();
            pm.put("product_id", p.getProductId());
            pm.put("brand", p.getBrand());
            pm.put("flavor_variant", p.getFlavorVariant());
            pm.put("category", p.getCategory());
            pm.put("sku", p.getSku());
            DistrictProductPricing dpp = pricingMap.get(p.getProductId());
            pm.put("base_price", dpp != null && dpp.getSupplierPrice() != null ? dpp.getSupplierPrice() : p.getBasePrice());
            pm.put("supplier_price", dpp != null && dpp.getSupplierPrice() != null ? dpp.getSupplierPrice() : p.getSupplierPrice());
            pm.put("outlet_price", dpp != null && dpp.getOutletPrice() != null ? dpp.getOutletPrice() : p.getOutletPrice());
            pm.put("retail_price", dpp != null && dpp.getRetailPrice() != null ? dpp.getRetailPrice() : p.getRetailPrice());
            pm.put("image_url", p.getImageUrl());

            // Supplier Depot live stock (in sync with Supplier's Regional Depot)
            int liveDepotStock;
            if (!supplierPurchasedFromSuperadmin.isEmpty()) {
                int pur = supplierPurchasedFromSuperadmin.getOrDefault(p.getProductId(), 0);
                int sold = supplierSoldMap.getOrDefault(p.getProductId(), 0);
                liveDepotStock = Math.max(0, pur - sold);
            } else {
                liveDepotStock = depotStockMap.getOrDefault(p.getProductId(), 50);
            }
            pm.put("depot_buffer_stock", liveDepotStock);

            // Sales Officer's own live purchased buffer stock
            int soPurchasedStock = 0;
            if (soInvMap.containsKey(p.getProductId())) {
                soPurchasedStock = Math.max(0, soInvMap.get(p.getProductId()));
            } else {
                int pur = purchasedMap.getOrDefault(p.getProductId(), 0);
                int dist = distributedMap.getOrDefault(p.getProductId(), 0);
                soPurchasedStock = Math.max(0, pur - dist);
            }
            pm.put("so_purchased_stock", soPurchasedStock);
            productCatalog.add(pm);
        }

        // Open Branch Requisitions in this officer's territory
        List<Map<String, Object>> requisitions = new ArrayList<>();
        try {
            requisitions = jdbcTemplate.queryForList(
                    "SELECT r.*, o.outlet_name, o.franchise_name, o.branch_name, o.area, " +
                    "p.size_volume, p.sku, p.packaging " +
                    "FROM outlet_requisitions r " +
                    "JOIN outlets o ON r.outlet_id = o.outlet_id " +
                    "LEFT JOIN products p ON r.product_id = p.product_id " +
                    "WHERE (r.sales_officer_id = ? OR LOWER(o.area) LIKE ? OR LOWER(?) LIKE LOWER(o.area)) " +
                    "ORDER BY r.created_date DESC LIMIT 50",
                    officer.getId(), "%" + targetArea + "%", targetArea
            );
        } catch (Exception ignored) {}

        // Current Month Target & Financial Spent Calculation
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime startOfMonth = now.withDayOfMonth(1).withHour(0).withMinute(0).withSecond(0);
        java.time.YearMonth yearMonth = java.time.YearMonth.from(now);
        int daysInMonth = yearMonth.lengthOfMonth();
        int currentDay = now.getDayOfMonth();
        int daysLeft = Math.max(0, daysInMonth - currentDay);
        String monthName = now.getMonth().getDisplayName(java.time.format.TextStyle.FULL, Locale.ENGLISH) + " " + now.getYear();
        String endOfMonthStr = yearMonth.atEndOfMonth().toString();

        BigDecimal monthlyTarget = officer.getMonthlyTarget() != null ? officer.getMonthlyTarget() : new BigDecimal("2000000.00");

        // Amount spent buying products from supplier in current month (strictly for confirmed/dispatched purchases)
        BigDecimal amountSpent = BigDecimal.ZERO;
        BigDecimal pendingSpent = BigDecimal.ZERO;
        try {
            Double spentSum = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(total_amount), 0) FROM outlet_requisitions " +
                "WHERE (sales_officer_id = ? OR outlet_remarks LIKE ?) AND status IN ('DISPATCHED', 'COMPLETED') AND created_date >= ?",
                Double.class,
                officer.getId(),
                "%[" + officer.getName() + "%",
                startOfMonth
            );
            if (spentSum != null) {
                amountSpent = BigDecimal.valueOf(spentSum).setScale(2, java.math.RoundingMode.HALF_UP);
            }

            Double pendingSum = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(total_amount), 0) FROM outlet_requisitions " +
                "WHERE (sales_officer_id = ? OR outlet_remarks LIKE ?) AND status = 'PENDING' AND created_date >= ?",
                Double.class,
                officer.getId(),
                "%[" + officer.getName() + "%",
                startOfMonth
            );
            if (pendingSum != null) {
                pendingSpent = BigDecimal.valueOf(pendingSum).setScale(2, java.math.RoundingMode.HALF_UP);
            }
        } catch (Exception ignored) {}

        BigDecimal remainingTarget = monthlyTarget.subtract(amountSpent);
        if (remainingTarget.compareTo(BigDecimal.ZERO) < 0) {
            remainingTarget = BigDecimal.ZERO;
        }

        double progressPct = 0.0;
        if (monthlyTarget.compareTo(BigDecimal.ZERO) > 0) {
            progressPct = Math.min(100.0, (amountSpent.doubleValue() / monthlyTarget.doubleValue()) * 100.0);
        }
        boolean isTargetMet = amountSpent.compareTo(monthlyTarget) >= 0;

        // Query distributions to outlets (SO receives NO profit - SO only achieves monthly target)
        BigDecimal totalProfitGained = BigDecimal.ZERO;
        BigDecimal totalDistributionRevenue = BigDecimal.ZERO;
        BigDecimal totalDistributionCost = BigDecimal.ZERO;
        int totalUnitsSold = 0;

        try {
            Map<String, Object> summary = jdbcTemplate.queryForMap(
                "SELECT COALESCE(SUM(total_revenue), 0) as total_revenue, " +
                "COALESCE(SUM(total_cost), 0) as total_cost, " +
                "COALESCE(SUM(quantity), 0) as total_units " +
                "FROM sales_officer_distributions WHERE sales_officer_id = ?",
                officer.getId()
            );
            if (summary != null) {
                if (summary.get("total_revenue") != null) totalDistributionRevenue = new BigDecimal(summary.get("total_revenue").toString()).setScale(2, java.math.RoundingMode.HALF_UP);
                if (summary.get("total_cost") != null) totalDistributionCost = new BigDecimal(summary.get("total_cost").toString()).setScale(2, java.math.RoundingMode.HALF_UP);
                if (summary.get("total_units") != null) totalUnitsSold = ((Number) summary.get("total_units")).intValue();
            }
        } catch (Exception ignored) {}

        // Recent distributions list with store & product details
        List<Map<String, Object>> distributions = new ArrayList<>();
        try {
            distributions = jdbcTemplate.queryForList(
                "SELECT d.*, o.outlet_name, o.branch_name, o.franchise_name, p.brand, p.flavor_variant, p.sku, p.size_volume, p.packaging " +
                "FROM sales_officer_distributions d " +
                "JOIN outlets o ON d.outlet_id = o.outlet_id " +
                "JOIN products p ON d.product_id = p.product_id " +
                "WHERE d.sales_officer_id = ? " +
                "ORDER BY d.distribution_date DESC LIMIT 50",
                officer.getId()
            );
        } catch (Exception ignored) {}

        Map<String, Object> targetSummary = new HashMap<>();
        targetSummary.put("monthly_target", monthlyTarget);
        targetSummary.put("amount_spent", amountSpent);
        targetSummary.put("pending_spent", pendingSpent);
        targetSummary.put("remaining_target", remainingTarget);
        targetSummary.put("progress_percentage", Math.round(progressPct * 100.0) / 100.0);
        targetSummary.put("is_target_met", isTargetMet);
        targetSummary.put("month_name", monthName);
        targetSummary.put("days_left", daysLeft);
        targetSummary.put("end_of_month", endOfMonthStr);
        targetSummary.put("total_profit_gained", totalProfitGained);
        targetSummary.put("total_distribution_revenue", totalDistributionRevenue);
        targetSummary.put("total_distribution_cost", totalDistributionCost);
        targetSummary.put("total_units_sold_to_outlets", totalUnitsSold);

        Map<String, Object> response = new HashMap<>();
        response.put("sales_officer", officer);
        response.put("supplier", supplier);
        response.put("selected_supplier", supplier);
        List<SupplierProfile> effectiveSuppliers = (officer.getAllocatedSuppliers() != null && !officer.getAllocatedSuppliers().isEmpty())
                ? officer.getAllocatedSuppliers()
                : (supplier != null ? List.of(supplier) : List.of());
        response.put("suppliers", effectiveSuppliers);
        response.put("allocated_suppliers", effectiveSuppliers);

        // Build allocated suppliers hierarchy with nested PSRs and transactions (BATCH-OPTIMIZED)
        List<Map<String, Object>> allocatedSuppliersWithPsrs = new ArrayList<>();

        // 1. Fetch all PSRs for this Sales Officer once (Single indexed query)
        List<Map<String, Object>> allSoPsrs = jdbcTemplate.queryForList(
            "SELECT id, psr_code, name, phone, email, sub_route, assigned_area, status, target_cases, target_sku_ounces, supplier_id, supplier_name " +
            "FROM pre_sales_officers WHERE sales_officer_id = ?",
            officer.getId()
        );
        Map<Long, List<Map<String, Object>>> psrsBySupplier = new HashMap<>();
        for (Map<String, Object> p : allSoPsrs) {
            Long sid = p.get("supplier_id") != null ? ((Number) p.get("supplier_id")).longValue() : 1L;
            psrsBySupplier.computeIfAbsent(sid, k -> new ArrayList<>()).add(p);
        }

        // 2. Fetch recent orders for this Sales Officer once (Single indexed query)
        List<Map<String, Object>> allSoOrders = jdbcTemplate.queryForList(
            "SELECT id, order_code, psr_id, psr_name, sales_officer_id, outlet_id, outlet_name, sub_route, " +
            "product_id, product_name, quantity, unit_price, total_amount, urgency, status, supplier_id, supplier_name, created_at, updated_at " +
            "FROM psr_orders WHERE sales_officer_id = ? ORDER BY id DESC FETCH FIRST 200 ROWS ONLY",
            officer.getId()
        );
        Map<Long, List<Map<String, Object>>> ordersBySupplier = new HashMap<>();
        for (Map<String, Object> o : allSoOrders) {
            Long sid = o.get("supplier_id") != null ? ((Number) o.get("supplier_id")).longValue() : 1L;
            ordersBySupplier.computeIfAbsent(sid, k -> new ArrayList<>()).add(o);
        }

        for (SupplierProfile sp : effectiveSuppliers) {
            Map<String, Object> supData = new HashMap<>();
            supData.put("id", sp.getId());
            supData.put("supplier_id", sp.getId());
            supData.put("business_name", sp.getBusinessName());
            supData.put("trade_license_number", sp.getTradeLicenseNumber());
            supData.put("depot_address", sp.getDepotAddress());
            supData.put("phone_number", sp.getPhoneNumber());
            supData.put("division_name", sp.getDivisionName());
            supData.put("is_verified", sp.getIsVerified());

            List<Map<String, Object>> psrsUnderSup = psrsBySupplier.getOrDefault(sp.getId(), Collections.emptyList());
            List<Map<String, Object>> ordersUnderSup = ordersBySupplier.getOrDefault(sp.getId(), Collections.emptyList());

            int totalCases = 0;
            BigDecimal totalAmt = BigDecimal.ZERO;
            for (Map<String, Object> ord : ordersUnderSup) {
                if (ord.get("quantity") != null) totalCases += ((Number) ord.get("quantity")).intValue();
                if (ord.get("total_amount") != null) {
                    try {
                        totalAmt = totalAmt.add(new BigDecimal(ord.get("total_amount").toString()));
                    } catch (Exception ignored) {}
                }
            }

            supData.put("psrs", psrsUnderSup);
            supData.put("psr_count", psrsUnderSup.size());
            supData.put("transactions", ordersUnderSup);
            supData.put("transactions_count", ordersUnderSup.size());
            supData.put("total_cases_ordered", totalCases);
            supData.put("total_order_amount", totalAmt);

            allocatedSuppliersWithPsrs.add(supData);
        }
        response.put("allocated_suppliers_hierarchy", allocatedSuppliersWithPsrs);

        response.put("supplier_purchased_stocks", supplierPurchasedStocks);
        response.put("supplier_total_cases_purchased", supplierTotalCasesPurchased);
        response.put("supplier_psrs", supplierPsrs);
        response.put("outlets", territoryOutlets);
        response.put("outlet_count", territoryOutlets.size());
        response.put("products", productCatalog);
        response.put("requisitions", requisitions);

        // Query SO's own stock purchases from Regional Suppliers (SO-REQ-%)
        List<Map<String, Object>> soSupplierPurchases = new ArrayList<>();
        try {
            soSupplierPurchases = jdbcTemplate.queryForList(
                "SELECT r.id, r.requisition_code, r.product_id, " +
                "COALESCE(r.product_name, p.brand || ' ' || p.flavor_variant) AS product_name, " +
                "p.size_volume, p.sku, COALESCE(r.supplier_id, ?) AS supplier_id, " +
                "COALESCE(sp.business_name, 'Regional Supplier') AS supplier_name, " +
                "r.quantity, r.unit_price, r.total_amount, r.status, r.created_date AS purchase_date " +
                "FROM outlet_requisitions r " +
                "LEFT JOIN products p ON r.product_id = p.product_id " +
                "LEFT JOIN supplier_profiles sp ON COALESCE(r.supplier_id, ?) = sp.id " +
                "WHERE r.sales_officer_id = ? AND (r.requisition_code LIKE 'SO-REQ-%' OR r.outlet_id IS NULL) " +
                "ORDER BY r.created_date DESC",
                activeSupplierId, activeSupplierId, officer.getId()
            );
        } catch (Exception ignored) {}
        response.put("so_supplier_purchases", soSupplierPurchases);
        response.put("financial_target", targetSummary);
        response.put("distributions", distributions);
        response.put("stats", Map.of(
                "total_outlets", territoryOutlets.size(),
                "pending_demands", requisitions.stream().filter(r -> "PENDING".equals(r.get("status"))).count(),
                "total_products", products.size(),
                "monthly_target", monthlyTarget,
                "amount_spent", amountSpent,
                "remaining_target", remainingTarget,
                "total_profit_gained", totalProfitGained
        ));

        return ResponseEntity.ok(response);
    }

    /**
     * Sales Officer Direct Distribution to Outlet is disabled.
     * All stocks to outlets are dispatched exclusively by Regional Suppliers (from SO purchased stock).
     */
    @PostMapping("/api/v1/sales-officer/distribute")
    public ResponseEntity<?> distributeStockToOutlet(@RequestBody(required = false) Map<String, Object> payload) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(ApiResponse.fail(
                "Direct supply by Sales Officers is disabled. All stocks are supplied and dispatched to outlets exclusively by Regional Suppliers."
        ));
    }

    private void enrichSalesOfficers(List<SalesOfficer> list) {
        if (list.isEmpty()) return;

        Map<Long, String> supplierNames = new HashMap<>();
        Map<Long, SupplierProfile> supplierMap = new HashMap<>();
        List<SupplierProfile> suppliers = supplierProfileRepository.findAll();
        for (SupplierProfile sp : suppliers) {
            supplierNames.put(sp.getId(), sp.getBusinessName());
            supplierMap.put(sp.getId(), sp);
        }

        Map<String, Integer> outletCountByArea = new HashMap<>();
        try {
            jdbcTemplate.query("SELECT LOWER(TRIM(area)) as area, COUNT(*) as cnt FROM outlets GROUP BY LOWER(TRIM(area))",
                    rs -> { outletCountByArea.put(rs.getString("area"), rs.getInt("cnt")); });
        } catch (Exception ignored) {}

        for (SalesOfficer so : list) {
            so.setSupplierName(supplierNames.getOrDefault(so.getSupplierId(), "Regional Logistics Hub"));

            List<SupplierProfile> allocSups = new ArrayList<>();
            if (so.getAllocatedSupplierIds() != null && !so.getAllocatedSupplierIds().trim().isEmpty()) {
                String[] parts = so.getAllocatedSupplierIds().split(",");
                for (String p : parts) {
                    try {
                        Long sid = Long.parseLong(p.trim());
                        if (supplierMap.containsKey(sid)) {
                            allocSups.add(supplierMap.get(sid));
                        }
                    } catch (Exception ignored) {}
                }
            }
            if (allocSups.isEmpty()) {
                if (so.getSupplierId() != null && supplierMap.containsKey(so.getSupplierId())) {
                    allocSups.add(supplierMap.get(so.getSupplierId()));
                }
            }
            so.setAllocatedSuppliers(allocSups);

            // Count outlets in this sales officer's assigned area in O(1)
            String soArea = so.getAssignedArea() != null ? so.getAssignedArea().trim().toLowerCase() : "";
            int count = outletCountByArea.getOrDefault(soArea, 0);
            if (count == 0 && !soArea.isEmpty()) {
                for (Map.Entry<String, Integer> entry : outletCountByArea.entrySet()) {
                    if (entry.getKey() != null && (entry.getKey().contains(soArea) || soArea.contains(entry.getKey()))) {
                        count += entry.getValue();
                    }
                }
            }
            so.setOutletCount(count);
        }
    }

    private SupplierProfile resolveSupplierProfile(Long userId, Long supplierId) {
        if (supplierId != null) {
            return supplierProfileRepository.findById(supplierId).orElse(null);
        }
        if (userId != null) {
            Optional<SupplierProfile> opt = supplierProfileRepository.findByUserId(userId);
            if (opt.isPresent()) return opt.get();
            // Fallback for demo supplier id 4
            if (userId == 4L) {
                List<SupplierProfile> all = supplierProfileRepository.findAll();
                if (!all.isEmpty()) return all.get(0);
            }
        }
        List<SupplierProfile> all = supplierProfileRepository.findAll();
        return all.isEmpty() ? null : all.get(0);
    }

    private void validateAreaAllotment(SupplierProfile supplier, String city, String assignedArea) {
        String json = supplier.getAllocatedAreas();
        if (json == null || json.trim().isEmpty()) {
            return;
        }

        try {
            JsonNode root = objectMapper.readTree(json);
            Iterator<Map.Entry<String, JsonNode>> fields = root.fields();
            boolean cityFound = false;
            boolean areaFound = false;

            while (fields.hasNext()) {
                Map.Entry<String, JsonNode> entry = fields.next();
                if (entry.getKey().equalsIgnoreCase(city)) {
                    cityFound = true;
                    JsonNode arr = entry.getValue();
                    if (arr.isArray()) {
                        for (JsonNode item : arr) {
                            if (item.asText().equalsIgnoreCase(assignedArea)) {
                                areaFound = true;
                                break;
                            }
                        }
                    }
                    break;
                }
            }

            if (!cityFound) {
                throw new IllegalArgumentException("City '" + city + "' is not in Supplier " + supplier.getBusinessName() + "'s allocated cities");
            }
            if (!areaFound) {
                throw new IllegalArgumentException("Area '" + assignedArea + "' is not within Supplier " + supplier.getBusinessName() + "'s approved areas for " + city);
            }
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            // Json parsing error fallback
        }
    }
    /**
     * Sales Officer requests products from their linked Supplier
     */
    @PostMapping("/api/v1/sales-officer/request-stock")
    @Transactional
    public ResponseEntity<?> requestStockFromSupplier(@RequestBody Map<String, Object> payload) {
        try {
            Long officerId = Long.parseLong(payload.get("sales_officer_id").toString());
            String urgency = payload.getOrDefault("urgency", "NORMAL").toString();
            String notes = payload.getOrDefault("notes", "Territory demand request by Sales Officer").toString();

            // Support both multi-product bulk "items" array and single { product_id, quantity }
            List<Map<String, Object>> rawItems = new ArrayList<>();
            if (payload.get("items") instanceof List<?>) {
                for (Object obj : (List<?>) payload.get("items")) {
                    if (obj instanceof Map<?, ?>) {
                        @SuppressWarnings("unchecked")
                        Map<String, Object> m = (Map<String, Object>) obj;
                        rawItems.add(m);
                    }
                }
            }
            if (rawItems.isEmpty() && payload.get("product_id") != null && payload.get("quantity") != null) {
                Map<String, Object> single = new HashMap<>();
                single.put("product_id", payload.get("product_id"));
                single.put("quantity", payload.get("quantity"));
                rawItems.add(single);
            }
            if (rawItems.isEmpty()) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Please provide at least one product and quantity."));
            }

            SalesOfficer officer = salesOfficerRepository.findById(officerId)
                    .orElseThrow(() -> new IllegalArgumentException("Sales Officer not found"));

            Long targetSupplierId = null;
            if (payload.containsKey("supplier_id") && payload.get("supplier_id") != null) {
                try {
                    targetSupplierId = Long.parseLong(payload.get("supplier_id").toString());
                } catch (Exception ignored) {}
            }
            final Long finalSupplierId = targetSupplierId != null ? targetSupplierId : officer.getSupplierId();

            SupplierProfile supplier = supplierProfileRepository.findById(finalSupplierId)
                    .orElseThrow(() -> new IllegalArgumentException("Target Supplier not found with ID: " + finalSupplierId));

            String baseReqCode = "SO-REQ-" + (100000 + new Random().nextInt(900000));
            Long targetDistrictId = supplier.getPrimaryDistrictId() != null ? supplier.getPrimaryDistrictId() : 1L;
            String area = officer.getAssignedArea() != null ? officer.getAssignedArea() : "Territory";

            int totalQuantitySum = 0;
            int totalFreeBonusSum = 0;
            List<String> itemSummaryList = new ArrayList<>();
            Long lastFreeProductId = 0L;
            String lastFreeProductName = "";
            String lastTradeOfferTitle = "NONE";
            boolean anyTradePackage = false;

            for (int idx = 0; idx < rawItems.size(); idx++) {
                Map<String, Object> item = rawItems.get(idx);
                Long productId = Long.parseLong(item.get("product_id").toString());
                int quantity = Integer.parseInt(item.get("quantity").toString());
                if (quantity <= 0) continue;

                Product product = productRepository.findById(productId)
                        .orElseThrow(() -> new IllegalArgumentException("Product not found: " + productId));

                String reqCode = rawItems.size() == 1 ? baseReqCode : (baseReqCode + "-" + (idx + 1));

                BigDecimal unitPrice = districtProductPricingRepository.findByDistrictIdAndProductId(targetDistrictId, productId)
                        .map(DistrictProductPricing::getOutletPrice)
                        .orElse(product.getOutletPrice() != null ? product.getOutletPrice() : (product.getBasePrice() != null ? product.getBasePrice() : BigDecimal.ZERO));
                BigDecimal totalAmount = unitPrice.multiply(BigDecimal.valueOf(quantity));

                // Trade Offer Check: Check if an active trade offer applies to this product
                List<TradeOffer> offers = tradeOfferRepository.findByBuyProductIdAndStatus(productId, "ACTIVE");
                TradeOffer matchedOffer = null;
                if (offers != null && !offers.isEmpty()) {
                    for (TradeOffer o : offers) {
                        if (o.getDistrictId() != null && o.getDistrictId().equals(targetDistrictId)) {
                            matchedOffer = o;
                            break;
                        }
                    }
                    if (matchedOffer == null) {
                        matchedOffer = offers.get(0);
                    }
                }

                Long freeProductId = null;
                String freeProductName = null;
                int freeBonusQty = 0;
                boolean isTradePackage = false;
                Long tradeOfferId = null;

                if (matchedOffer != null) {
                    int buyThreshold = (matchedOffer.getBuyQuantityCases() != null && matchedOffer.getBuyQuantityCases() > 0)
                            ? matchedOffer.getBuyQuantityCases() : 10;
                    int freePerTier = (matchedOffer.getFreeQuantityCases() != null && matchedOffer.getFreeQuantityCases() > 0)
                            ? matchedOffer.getFreeQuantityCases() : 1;

                    if (quantity >= buyThreshold) {
                        int bundles = quantity / buyThreshold;
                        freeBonusQty = bundles * freePerTier;
                        if (freeBonusQty > 0) {
                            freeProductId = matchedOffer.getFreeProductId();
                            freeProductName = matchedOffer.getFreeProductName();
                            isTradePackage = true;
                            tradeOfferId = matchedOffer.getId();
                            anyTradePackage = true;
                            lastFreeProductId = freeProductId;
                            lastFreeProductName = freeProductName;
                            lastTradeOfferTitle = matchedOffer.getTitle();
                        }
                    }
                }

                String remarks = "Sales Officer Buffer Purchase [" + officer.getName() + " - " + area + " via " + supplier.getBusinessName() + "]: " + notes;
                if (freeBonusQty > 0 && freeProductName != null) {
                    remarks += " | 🎁 Trade Offer Applied: +" + freeBonusQty + " FREE Cases of " + freeProductName;
                }

                String fullProductName = product.getBrand() + " " + product.getFlavorVariant();
                // Save requisition with outlet_id = null and supplier_id so it is held separate as SO purchased buffer stock from that supplier
                jdbcTemplate.update(
                    "INSERT INTO outlet_requisitions (requisition_code, outlet_id, product_id, product_name, quantity, unit_price, total_amount, urgency, status, outlet_remarks, sales_officer_id, supplier_id, free_product_id, free_product_name, free_quantity, is_trade_package, trade_offer_id, created_date, updated_date) " +
                    "VALUES (?, NULL, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
                    reqCode, productId, fullProductName + (freeBonusQty > 0 ? " [🎁 +" + freeBonusQty + " Free " + freeProductName + "]" : ""),
                    quantity, unitPrice, totalAmount, urgency,
                    remarks,
                    officer.getId(), supplier.getId(),
                    freeProductId, freeProductName, freeBonusQty, isTradePackage ? 1 : 0, tradeOfferId
                );

                // Record transaction in FreeStockTransaction ledger for complete visibility
                if (freeBonusQty > 0 && freeProductId != null) {
                    try {
                        FreeStockTransaction fst = new FreeStockTransaction();
                        fst.setOfferId(tradeOfferId);
                        fst.setOfferTitle(matchedOffer.getTitle());
                        fst.setRequisitionCode(reqCode);
                        fst.setDistrictId(targetDistrictId);
                        fst.setDistrictName(supplier.getDivisionName() != null ? supplier.getDivisionName() : "Dhaka");
                        fst.setOutletId(0L);
                        fst.setOutletName("Sales Officer Buffer [" + officer.getName() + "]");
                        fst.setSupplierId(supplier.getId());
                        fst.setSupplierName(supplier.getBusinessName());
                        fst.setProductId(freeProductId);
                        fst.setProductName(freeProductName);
                        fst.setCasesSupplied(freeBonusQty);
                        fst.setSalesOfficerId(officer.getId());
                        fst.setSalesOfficerName(officer.getName());
                        fst.setSubRoute(area != null ? area : "Territory Corridor");
                        fst.setEchelonStage("SUPPLIER_TO_SO");
                        fst.setStatus("APPLIED_TO_SO_ORDER");
                        Optional<FreeStock> fsOpt = freeStockRepository.findByOfferId(tradeOfferId);
                        if (fsOpt.isEmpty()) {
                            fsOpt = freeStockRepository.findByDistrictIdAndProductId(targetDistrictId, freeProductId);
                        }
                        if (fsOpt.isPresent()) {
                            fst.setRemainingCases(fsOpt.get().getRemainingCases());
                        }
                        fst.setTransactionDate(LocalDateTime.now());
                        transactionRepository.save(fst);
                    } catch (Exception ex) {
                        System.err.println("[SalesOfficerController] Free stock transaction log note: " + ex.getMessage());
                    }
                }

                totalQuantitySum += quantity;
                totalFreeBonusSum += freeBonusQty;
                itemSummaryList.add(fullProductName + " ×" + quantity);
            }

            if (totalQuantitySum <= 0) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Please enter a valid quantity (> 0)."));
            }

            String joinedSummary = String.join(", ", itemSummaryList);

            // Create ONE single notification for Supplier for the entire request
            try {
                AppNotification notif = new AppNotification();
                notif.setRecipientRole("SUPPLIER");
                notif.setRecipientUserId(supplier.getUserId());
                notif.setTitle(rawItems.size() > 1
                        ? "New Bulk Stock Request (" + rawItems.size() + " Products) from Sales Officer " + officer.getName()
                        : "New Product Request from Sales Officer " + officer.getName());
                notif.setMessage("Sales Officer " + officer.getName() + " (" + area + " zone) requested " + totalQuantitySum + " cases (" + joinedSummary + ") [" + urgency + " priority]."
                        + (totalFreeBonusSum > 0 ? " Included Trade Scheme Bonus: +" + totalFreeBonusSum + " Free Cases." : ""));
                notif.setType("SALES_OFFICER_REQUISITION");
                notif.setReferenceCode(baseReqCode);
                notificationRepository.save(notif);
            } catch (Exception ignored) {}

            Map<String, Object> resp = new LinkedHashMap<>();
            resp.put("success", true);
            resp.put("message", "Requisition " + baseReqCode + " (" + itemSummaryList.size() + " product(s), " + totalQuantitySum + " cases) successfully submitted to Supplier " + supplier.getBusinessName() + "!"
                    + (totalFreeBonusSum > 0 ? " Includes +" + totalFreeBonusSum + " FREE bonus cases on Trade Scheme!" : ""));
            resp.put("requisition_code", baseReqCode);
            resp.put("sales_officer", officer.getName());
            resp.put("product_name", joinedSummary);
            resp.put("quantity", totalQuantitySum);
            resp.put("items_count", itemSummaryList.size());
            resp.put("free_product_id", lastFreeProductId);
            resp.put("free_product_name", lastFreeProductName);
            resp.put("free_quantity", totalFreeBonusSum);
            resp.put("trade_offer_applied", lastTradeOfferTitle);
            resp.put("is_trade_package", anyTradePackage);
            resp.put("supplier_user_id", supplier.getUserId());

            return ResponseEntity.ok(resp);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(ApiResponse.fail("Stock request failed: " + e.getMessage()));
        }
    }

    /**
     * Deactivate a Pre-Sales Officer (PSR) under this Sales Officer.
     * When deactivated, their post and allocated sub-route become empty/vacant.
     */
    @PostMapping("/api/v1/sales-officer/{soId}/psr/{psrId}/deactivate")
    @Transactional
    public ResponseEntity<?> deactivatePsr(@PathVariable Long soId, @PathVariable Long psrId, @RequestBody(required = false) Map<String, Object> req) {
        Optional<SalesOfficer> soOpt = salesOfficerRepository.findById(soId);
        if (soOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Sales Officer not found: " + soId));
        }
        Optional<PreSalesOfficer> psrOpt = psrRepository.findById(psrId);
        if (psrOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "PSR not found: " + psrId));
        }
        PreSalesOfficer psr = psrOpt.get();
        if (psr.getSalesOfficerId() != null && !psr.getSalesOfficerId().equals(soId)) {
            return ResponseEntity.badRequest().body(Map.of("error", "PSR does not belong to this Sales Officer."));
        }

        String reason = req != null && req.containsKey("reason") && req.get("reason") != null
                ? req.get("reason").toString() : "Deactivated by Sales Officer " + soOpt.get().getName();

        psr.setStatus("INACTIVE");
        psr.setNotes((psr.getNotes() != null ? psr.getNotes() + " | " : "") + "[DEACTIVATED on " + LocalDateTime.now() + ": " + reason + "]");
        psrRepository.save(psr);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "PSR " + psr.getName() + " (" + psr.getPsrCode() + ") deactivated successfully. Allocated sub-route '" + psr.getSubRoute() + "' is now vacant and ready for ASM requisition.",
                "psr", psr,
                "vacant_sub_route", psr.getSubRoute()
        ));
    }

    /**
     * Reactivate a Pre-Sales Officer (PSR).
     */
    @PostMapping("/api/v1/sales-officer/{soId}/psr/{psrId}/activate")
    @Transactional
    public ResponseEntity<?> activatePsr(@PathVariable Long soId, @PathVariable Long psrId) {
        Optional<PreSalesOfficer> psrOpt = psrRepository.findById(psrId);
        if (psrOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "PSR not found: " + psrId));
        }
        PreSalesOfficer psr = psrOpt.get();
        psr.setStatus("ACTIVE");
        psrRepository.save(psr);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "PSR " + psr.getName() + " reactivated successfully.",
                "psr", psr
        ));
    }

    /**
     * Get vacant routes under this Sales Officer (routes where PSR is inactive or unassigned).
     */
    @GetMapping("/api/v1/sales-officer/{soId}/vacant-routes")
    public ResponseEntity<?> getVacantRoutes(@PathVariable Long soId) {
        Optional<SalesOfficer> soOpt = salesOfficerRepository.findById(soId);
        if (soOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Sales Officer not found: " + soId));
        }
        SalesOfficer so = soOpt.get();

        List<PreSalesOfficer> allPsrs = psrRepository.findBySalesOfficerId(soId);
        List<Map<String, Object>> vacantRoutes = new ArrayList<>();

        for (PreSalesOfficer p : allPsrs) {
            if (!"ACTIVE".equalsIgnoreCase(p.getStatus())) {
                String route = p.getSubRoute();
                int outletCount = 0;
                try {
                    Integer count = jdbcTemplate.queryForObject(
                            "SELECT COUNT(*) FROM outlets WHERE sub_route = ? OR assigned_psr_id = ?",
                            Integer.class, route, p.getId()
                    );
                    outletCount = count != null ? count : 0;
                } catch (Exception ignored) {}

                vacantRoutes.add(Map.of(
                        "sub_route", route != null ? route : "Unassigned Sub-Route",
                        "assigned_area", p.getAssignedArea() != null ? p.getAssignedArea() : so.getAssignedArea(),
                        "city", so.getCity(),
                        "vacated_psr_id", p.getId(),
                        "vacated_psr_name", p.getName(),
                        "vacated_psr_code", p.getPsrCode(),
                        "outlets_count", outletCount,
                        "status", "VACANT"
                ));
            }
        }

        return ResponseEntity.ok(vacantRoutes);
    }

    /**
     * Sales Officer submits request to ASM for a replacement / new PSR on a vacant route.
     */
    @PostMapping("/api/v1/sales-officer/{soId}/request-psr")
    @Transactional
    public ResponseEntity<?> requestPsrFromAsm(@PathVariable Long soId, @RequestBody Map<String, Object> req) {
        Optional<SalesOfficer> soOpt = salesOfficerRepository.findById(soId);
        if (soOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Sales Officer not found: " + soId));
        }
        SalesOfficer so = soOpt.get();

        String subRoute = req.containsKey("sub_route") && req.get("sub_route") != null
                ? req.get("sub_route").toString().trim() : null;
        if (subRoute == null || subRoute.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Sub-route is required."));
        }

        Long vacatedPsrId = req.containsKey("vacated_psr_id") && req.get("vacated_psr_id") != null
                ? Long.parseLong(req.get("vacated_psr_id").toString()) : null;
        String vacatedPsrName = req.containsKey("vacated_psr_name") && req.get("vacated_psr_name") != null
                ? req.get("vacated_psr_name").toString() : null;

        if (vacatedPsrId != null && (vacatedPsrName == null || vacatedPsrName.isEmpty())) {
            psrRepository.findById(vacatedPsrId).ifPresent(p -> {});
        }

        String urgency = req.containsKey("urgency") && req.get("urgency") != null
                ? req.get("urgency").toString().toUpperCase() : "NORMAL";
        String soNotes = req.containsKey("so_notes") && req.get("so_notes") != null
                ? req.get("so_notes").toString().trim() : "";

        // Resolve target Area Sales Manager (ASM) for this Sales Officer
        AreaSalesManager targetAsm = null;
        if (req.containsKey("asm_id") && req.get("asm_id") != null) {
            targetAsm = asmRepository.findById(Long.parseLong(req.get("asm_id").toString())).orElse(null);
        }
        if (targetAsm == null && so.getAsmId() != null) {
            targetAsm = asmRepository.findById(so.getAsmId()).orElse(null);
        }
        if (targetAsm == null && so.getDistrictId() != null) {
            Optional<AreaSalesManager> distAsm = asmRepository.findByDistrictId(so.getDistrictId());
            if (distAsm.isPresent()) {
                targetAsm = distAsm.get();
            }
        }
        if (targetAsm == null) {
            List<AreaSalesManager> all = asmRepository.findAll();
            if (!all.isEmpty()) targetAsm = all.get(0);
        }

        String requestCode = "PSR-REQ-" + (int)(1000 + Math.random() * 9000);

        PsrAllocationRequest pReq = new PsrAllocationRequest();
        pReq.setRequestCode(requestCode);
        pReq.setSalesOfficerId(so.getId());
        pReq.setSalesOfficerName(so.getName());
        pReq.setSalesOfficerCode(so.getOfficerCode());
        pReq.setDistrictId(so.getDistrictId());
        pReq.setDistrictName(targetAsm != null ? targetAsm.getDistrictName() : "Dhaka");
        pReq.setCity(so.getCity());
        pReq.setAssignedArea(so.getAssignedArea());
        pReq.setSubRoute(subRoute);
        pReq.setVacatedPsrId(vacatedPsrId);
        pReq.setVacatedPsrName(vacatedPsrName);
        if (targetAsm != null) {
            pReq.setAsmId(targetAsm.getId());
            pReq.setAsmName(targetAsm.getName());
        }
        pReq.setUrgency(urgency);
        pReq.setSoNotes(soNotes);
        pReq.setStatus("PENDING");
        pReq.setCreatedAt(LocalDateTime.now());
        pReq.setUpdatedAt(LocalDateTime.now());

        PsrAllocationRequest saved = psrAllocationRequestRepository.save(pReq);

        // Notify ASM
        if (targetAsm != null) {
            try {
                AppNotification notif = new AppNotification();
                notif.setRecipientRole("ASM");
                notif.setRecipientUserId(targetAsm.getId());
                notif.setReferenceId(saved.getId());
                notif.setReferenceCode(saved.getRequestCode());
                notif.setType("PSR_REQUISITION");
                notif.setTitle("PSR Route Allocation Requisition: " + subRoute);
                notif.setMessage("Sales Officer " + so.getName() + " requested a replacement PSR for vacant route '" + subRoute + "' in " + so.getAssignedArea() + " (Urgency: " + urgency + ").");
                notif.setIsRead(false);
                notif.setCreatedAt(LocalDateTime.now());
                notificationRepository.save(notif);
            } catch (Exception ignored) {}
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Requisition " + saved.getRequestCode() + " transmitted to Area Sales Manager (" + (targetAsm != null ? targetAsm.getName() : "Regional ASM") + ") successfully.",
                "request", saved
        ));
    }

    /**
     * Get PSR allocation requests submitted by this Sales Officer.
     */
    @GetMapping("/api/v1/sales-officer/{soId}/psr-requests")
    public ResponseEntity<?> getSoPsrRequests(@PathVariable Long soId) {
        List<PsrAllocationRequest> list = psrAllocationRequestRepository.findBySalesOfficerIdOrderByCreatedAtDesc(soId);
        return ResponseEntity.ok(list);
    }

    /**
     * Get Supplier Budgets distributed by this Sales Officer.
     */
    @GetMapping("/api/v1/sales-officer/{soId}/supplier-budgets")
    public ResponseEntity<?> getSupplierBudgets(@PathVariable Long soId) {
        SalesOfficer officer = salesOfficerRepository.findById(soId).orElse(null);
        if (officer == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Sales Officer not found."));
        }

        Set<Long> allocatedSupplierIds = new LinkedHashSet<>();
        if (officer.getSupplierId() != null && officer.getSupplierId() > 0) {
            allocatedSupplierIds.add(officer.getSupplierId());
        }
        if (officer.getAllocatedSupplierIds() != null && !officer.getAllocatedSupplierIds().trim().isEmpty()) {
            for (String part : officer.getAllocatedSupplierIds().split(",")) {
                try {
                    long parsed = Long.parseLong(part.trim());
                    if (parsed > 0) allocatedSupplierIds.add(parsed);
                } catch (NumberFormatException ignored) {}
            }
        }

        List<SoSupplierBudget> savedBudgets = soSupplierBudgetRepository.findBySalesOfficerId(soId);
        Map<Long, SoSupplierBudget> budgetBySup = new HashMap<>();
        for (SoSupplierBudget b : savedBudgets) {
            budgetBySup.put(b.getSupplierId(), b);
            allocatedSupplierIds.add(b.getSupplierId());
        }

        Map<Long, SupplierProfile> supplierMap = new HashMap<>();
        supplierProfileRepository.findAllById(allocatedSupplierIds).forEach(sp -> supplierMap.put(sp.getId(), sp));

        List<Map<String, Object>> rows = new ArrayList<>();
        BigDecimal totalDistributed = BigDecimal.ZERO;
        BigDecimal totalDeducted = BigDecimal.ZERO;

        for (Long supId : allocatedSupplierIds) {
            SupplierProfile sp = supplierMap.get(supId);
            if (sp == null) continue;
            SoSupplierBudget b = budgetBySup.get(supId);
            BigDecimal allocated = b != null ? b.getAllocatedBudget() : BigDecimal.ZERO;
            BigDecimal deducted = b != null ? b.getDeductedAmount() : BigDecimal.ZERO;
            BigDecimal remaining = allocated.subtract(deducted);
            totalDistributed = totalDistributed.add(allocated);
            totalDeducted = totalDeducted.add(deducted);

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("supplier_id", supId);
            row.put("supplier_name", sp.getBusinessName());
            row.put("supplier_code", sp.getSupplierCode() != null ? sp.getSupplierCode() : "SUP-" + supId);
            row.put("allocated_budget", allocated);
            row.put("deducted_amount", deducted);
            row.put("remaining_budget", remaining);
            row.put("supplier_wallet_balance", sp.getWalletBalance() != null ? sp.getWalletBalance() : BigDecimal.ZERO);
            row.put("updated_at", b != null ? b.getUpdatedAt() : null);

            List<Map<String, Object>> spentDetails = new ArrayList<>();
            if (deducted.compareTo(BigDecimal.ZERO) > 0) {
                try {
                    List<Map<String, Object>> logRows = jdbcTemplate.queryForList(
                        "SELECT l.deduction_type, l.reference_code, l.product_name, l.outlet_name, l.quantity, l.unit_rate, l.amount, " +
                        "COALESCE(sr.status, l.status) AS status, l.created_at AS tx_date " +
                        "FROM so_budget_deduction_logs l " +
                        "LEFT JOIN stock_requisitions sr ON sr.requisition_code = l.reference_code " +
                        "WHERE l.sales_officer_id = ? AND l.supplier_id = ? " +
                        "ORDER BY l.created_at DESC, l.id DESC",
                        soId, supId
                    );
                    for (Map<String, Object> lr : logRows) {
                        Map<String, Object> d = new LinkedHashMap<>();
                        String dtype = lr.get("deduction_type") != null ? lr.get("deduction_type").toString() : "OUTLET_DISPATCH";
                        String prod = lr.get("product_name") != null ? lr.get("product_name").toString() : "Product";
                        String outletNm = lr.get("outlet_name") != null ? lr.get("outlet_name").toString() : "";
                        d.put("type", dtype);
                        d.put("reference_code", lr.get("reference_code"));
                        d.put("details", !outletNm.isEmpty() ? (outletNm + " — " + prod) : prod);
                        d.put("quantity", lr.get("quantity"));
                        d.put("unit_rate", lr.get("unit_rate"));
                        d.put("amount", lr.get("amount"));
                        d.put("tx_date", lr.get("tx_date"));
                        d.put("status", lr.get("status"));
                        spentDetails.add(d);
                    }
                } catch (Exception ignored) {}
            }
            row.put("spent_details", spentDetails);
            rows.add(row);
        }

        BigDecimal soBudget = officer.getMonthlyTarget() != null ? officer.getMonthlyTarget() : BigDecimal.ZERO;
        BigDecimal unallocated = soBudget.subtract(totalDistributed);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("sales_officer_id", officer.getId());
        res.put("so_budget", soBudget);
        res.put("total_distributed", totalDistributed);
        res.put("total_deducted", totalDeducted);
        res.put("remaining_unallocated", unallocated);
        res.put("budgets", rows);
        return ResponseEntity.ok(res);
    }

    /**
     * Allocate / distribute SO budget to one or more suppliers.
     */
    @PostMapping("/api/v1/sales-officer/{soId}/supplier-budgets")
    @Transactional
    public ResponseEntity<?> saveSupplierBudget(
            @PathVariable Long soId,
            @RequestBody Map<String, Object> body) {
        SalesOfficer officer = salesOfficerRepository.findById(soId).orElse(null);
        if (officer == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Sales Officer not found."));
        }

        List<Map<String, Object>> updates = new ArrayList<>();
        if (body.get("budgets") instanceof List<?>) {
            for (Object item : (List<?>) body.get("budgets")) {
                if (item instanceof Map<?, ?>) {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> m = (Map<String, Object>) item;
                    updates.add(m);
                }
            }
        } else if (body.get("supplier_id") != null) {
            updates.add(body);
        }

        if (updates.isEmpty()) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("No supplier budget updates provided."));
        }

        List<SoSupplierBudget> existing = soSupplierBudgetRepository.findBySalesOfficerId(soId);
        Map<Long, SoSupplierBudget> bySup = new HashMap<>();
        for (SoSupplierBudget b : existing) {
            bySup.put(b.getSupplierId(), b);
        }

        for (Map<String, Object> upd : updates) {
            Long supId = Long.parseLong(upd.get("supplier_id").toString());
            BigDecimal amount = new BigDecimal(upd.getOrDefault("allocated_budget", "0").toString());
            if (amount.compareTo(BigDecimal.ZERO) < 0) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Allocated budget cannot be negative."));
            }
            SoSupplierBudget record = bySup.computeIfAbsent(supId, k -> {
                SoSupplierBudget nb = new SoSupplierBudget();
                nb.setSalesOfficerId(soId);
                nb.setSupplierId(supId);
                nb.setDeductedAmount(BigDecimal.ZERO);
                return nb;
            });
            record.setAllocatedBudget(amount);
            record.setUpdatedAt(LocalDateTime.now());
        }

        BigDecimal soBudget = officer.getMonthlyTarget() != null ? officer.getMonthlyTarget() : BigDecimal.ZERO;
        BigDecimal totalDistributed = bySup.values().stream()
                .map(SoSupplierBudget::getAllocatedBudget)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (soBudget.compareTo(BigDecimal.ZERO) > 0 && totalDistributed.compareTo(soBudget) > 0) {
            return ResponseEntity.badRequest().body(ApiResponse.fail(
                    "Total distributed budget (৳" + totalDistributed + ") exceeds SO allocated budget (৳" + soBudget + ")."
            ));
        }

        soSupplierBudgetRepository.saveAll(bySup.values());
        for (Long supId : bySup.keySet()) {
            try {
                BigDecimal rem = jdbcTemplate.queryForObject(
                    "SELECT GREATEST(COALESCE(SUM(allocated_budget), 0) - COALESCE(SUM(deducted_amount), 0), 0) " +
                    "FROM so_supplier_budgets WHERE supplier_id = ?",
                    BigDecimal.class,
                    supId
                );
                if (rem != null) {
                    jdbcTemplate.update("UPDATE supplier_profiles SET wallet_balance = ?, updated_at = NOW() WHERE id = ?", rem, supId);
                }
            } catch (Exception ignored) {}
        }
        return getSupplierBudgets(soId);
    }

}