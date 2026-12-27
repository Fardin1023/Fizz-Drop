package com.fizzdrop.controller;

import com.fizzdrop.dto.ApiResponse;
import com.fizzdrop.dto.SupplyRequest;
import com.fizzdrop.entity.DistrictInventory;
import com.fizzdrop.entity.DistrictProductPricing;
import com.fizzdrop.entity.Outlet;
import com.fizzdrop.entity.Product;
import com.fizzdrop.entity.ShopInventory;
import com.fizzdrop.entity.SupplierProfile;
import com.fizzdrop.repository.DistrictInventoryRepository;
import com.fizzdrop.repository.DistrictProductPricingRepository;
import com.fizzdrop.repository.OutletRepository;
import com.fizzdrop.repository.ProductRepository;
import com.fizzdrop.repository.ShopInventoryRepository;
import com.fizzdrop.repository.SupplierProfileRepository;
import com.fizzdrop.entity.SupplierTransaction;
import com.fizzdrop.repository.SupplierTransactionRepository;
import com.fizzdrop.entity.SalesOfficer;
import com.fizzdrop.repository.SalesOfficerRepository;
import com.fizzdrop.entity.PreSalesOfficer;
import com.fizzdrop.repository.PreSalesOfficerRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import org.springframework.jdbc.core.JdbcTemplate;
import com.fizzdrop.repository.AppNotificationRepository;
import com.fizzdrop.entity.AppNotification;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/inventory")
public class InventoryController {

    private final ShopInventoryRepository inventoryRepository;
    private final ProductRepository productRepository;
    private final OutletRepository outletRepository;
    private final DistrictInventoryRepository districtInventoryRepository;
    private final SupplierProfileRepository supplierProfileRepository;
    private final JdbcTemplate jdbcTemplate;
    private final AppNotificationRepository notificationRepository;
    private final SupplierTransactionRepository supplierTransactionRepository;
    private final SalesOfficerRepository salesOfficerRepository;
    private final PreSalesOfficerRepository psrRepository;
    private final DistrictProductPricingRepository districtProductPricingRepository;

    public InventoryController(ShopInventoryRepository inventoryRepository,
                               ProductRepository productRepository,
                               OutletRepository outletRepository,
                               DistrictInventoryRepository districtInventoryRepository,
                               SupplierProfileRepository supplierProfileRepository,
                               JdbcTemplate jdbcTemplate,
                               AppNotificationRepository notificationRepository,
                               SupplierTransactionRepository supplierTransactionRepository,
                               SalesOfficerRepository salesOfficerRepository,
                               PreSalesOfficerRepository psrRepository,
                               DistrictProductPricingRepository districtProductPricingRepository) {
        this.inventoryRepository = inventoryRepository;
        this.productRepository = productRepository;
        this.outletRepository = outletRepository;
        this.districtInventoryRepository = districtInventoryRepository;
        this.supplierProfileRepository = supplierProfileRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.notificationRepository = notificationRepository;
        this.supplierTransactionRepository = supplierTransactionRepository;
        this.salesOfficerRepository = salesOfficerRepository;
        this.psrRepository = psrRepository;
        this.districtProductPricingRepository = districtProductPricingRepository;
    }

    /**
     * Supplier supplies a particular amount of products to a particular outlet in the database
     */
    @PostMapping("/supply")
    public ResponseEntity<?> supplyStockToOutlet(@RequestBody SupplyRequest req) {
        try {
            if (req.getProductId() == null) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Product ID is required"));
            }

            // Support Sales Officer direct supply: resolve outlet if salesOfficerId is supplied
            SalesOfficer targetOfficer = null;
            if (req.getSalesOfficerId() != null) {
                targetOfficer = salesOfficerRepository.findById(req.getSalesOfficerId()).orElse(null);
            }

            if (req.getOutletId() == null && targetOfficer != null) {
                String soArea = targetOfficer.getAssignedArea().toLowerCase().trim();
                Optional<Outlet> matched = outletRepository.findAll().stream()
                        .filter(o -> {
                            String oArea = o.getArea() != null ? o.getArea().toLowerCase().trim() : "";
                            String oAddr = o.getLocationAddress() != null ? o.getLocationAddress().toLowerCase().trim() : "";
                            return !soArea.isEmpty() && (oArea.contains(soArea) || soArea.contains(oArea) || oAddr.contains(soArea));
                        })
                        .findFirst();
                if (matched.isPresent()) {
                    req.setOutletId(matched.get().getOutletId());
                } else {
                    List<Outlet> allO = outletRepository.findAll();
                    req.setOutletId(allO.isEmpty() ? 1L : allO.get(0).getOutletId());
                }
            }

            if (req.getOutletId() == null && req.getSalesOfficerId() == null) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Sales Officer or Destination selection is required"));
            }
            if (req.getQuantity() == null || req.getQuantity() <= 0) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Supply quantity must be greater than 0"));
            }

        // Verify product exists in database
        Optional<Product> prodOpt = productRepository.findById(req.getProductId());
        if (prodOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.fail("Product with ID " + req.getProductId() + " not found in database"));
        }
        Product product = prodOpt.get();

        // Verify outlet exists in database or fallback to territory outlet
        Optional<Outlet> outletOpt = req.getOutletId() != null ? outletRepository.findById(req.getOutletId()) : Optional.empty();
        Outlet outlet = null;
        if (outletOpt.isPresent()) {
            outlet = outletOpt.get();
        } else if (targetOfficer != null) {
            String soArea = targetOfficer.getAssignedArea().toLowerCase().trim();
            outlet = outletRepository.findAll().stream()
                    .filter(o -> {
                        String oArea = o.getArea() != null ? o.getArea().toLowerCase().trim() : "";
                        return !soArea.isEmpty() && (oArea.contains(soArea) || soArea.contains(oArea));
                    })
                    .findFirst()
                    .orElse(outletRepository.findAll().stream().findFirst().orElse(null));
        } else {
            outlet = outletRepository.findAll().stream().findFirst().orElse(null);
        }
        if (outlet == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.fail("Outlet destination not found in database"));
        }
        req.setOutletId(outlet.getOutletId());

        boolean isUnrequestedDirectSupply = (req.getRequisitionId() == null || req.getRequisitionId() <= 0);

        // Enforce supplier depot stock validation ONLY for direct proactive push (outlet requisitions are dispatched from SO purchased buffer stock)
        Long resolvedUserId = (req.getUserId() != null && req.getUserId() > 0) ? req.getUserId() : 4L;
        SupplierProfile sp = supplierProfileRepository.findByUserId(resolvedUserId).orElse(null);
        if (sp == null) {
            List<SupplierProfile> all = supplierProfileRepository.findAll();
            if (!all.isEmpty()) sp = all.get(0);
        }
        if (isUnrequestedDirectSupply && sp != null) {
            List<Long> districtIds = new ArrayList<>();
            if (sp.getCoveredDistrictIds() != null && !sp.getCoveredDistrictIds().trim().isEmpty()) {
                for (String sid : sp.getCoveredDistrictIds().split(",")) {
                    try {
                        districtIds.add(Long.parseLong(sid.trim()));
                    } catch (NumberFormatException ignored) {}
                }
            }
            if (districtIds.isEmpty() && sp.getPrimaryDistrictId() != null) {
                districtIds.add(sp.getPrimaryDistrictId());
            }

            int availableDepotStock = 0;
            for (Long distId : districtIds) {
                var distInv = districtInventoryRepository.findByDistrictIdAndProductId(distId, product.getProductId());
                availableDepotStock += distInv.map(DistrictInventory::getCurrentStock).orElse(0);
            }

            // 1. Depot stock validation: reject if out of stock
            if (availableDepotStock <= 0) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Cannot dispatch: Supplier depot stock is 0 cases (out of stock). Please request stock from Superadmin first."));
            }
            // 2. Beyond stock limit logic: Cannot give products beyond available depot stock
            if (req.getQuantity() > availableDepotStock) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Cannot dispatch beyond stock limit: You attempted to supply " + req.getQuantity() + " cases, but your depot only holds " + availableDepotStock + " cases. Adjust the quantity to at most " + availableDepotStock + " cases."));
            }
        }

        // Ensure governing Sales Officer is identified
        if (targetOfficer == null && outlet != null) {
            String oArea = outlet.getArea() != null ? outlet.getArea().toLowerCase().trim() : "";
            List<SalesOfficer> officers = salesOfficerRepository.findAll();
            targetOfficer = officers.stream()
                    .filter(so -> !oArea.isEmpty() && (oArea.contains(so.getAssignedArea().toLowerCase().trim()) || so.getAssignedArea().toLowerCase().trim().contains(oArea)))
                    .findFirst()
                    .orElse(officers.isEmpty() ? null : officers.get(0));
        }

        int availableDepotStock = 0;
        if (sp != null) {
            List<Long> districtIds = new ArrayList<>();
            if (sp.getCoveredDistrictIds() != null && !sp.getCoveredDistrictIds().trim().isEmpty()) {
                for (String sid : sp.getCoveredDistrictIds().split(",")) {
                    try { districtIds.add(Long.parseLong(sid.trim())); } catch (Exception ignored) {}
                }
            }
            if (districtIds.isEmpty() && sp.getPrimaryDistrictId() != null) districtIds.add(sp.getPrimaryDistrictId());
            for (Long distId : districtIds) {
                var distInv = districtInventoryRepository.findByDistrictIdAndProductId(distId, product.getProductId());
                availableDepotStock += distInv.map(DistrictInventory::getCurrentStock).orElse(0);
            }
        }

        // ENFORCE RULE: The supplier can dispatch products purchased by the SO or from Supplier depot stock
        if (targetOfficer != null) {
            int soPurchasedStock = getSalesOfficerPurchasedStock(targetOfficer.getId(), product.getProductId());
            if (soPurchasedStock < req.getQuantity() && availableDepotStock < req.getQuantity()) {
                return ResponseEntity.badRequest().body(ApiResponse.fail(
                    "Cannot dispatch: Insufficient stock. Supplier depot holds " + availableDepotStock + " cases, SO buffer holds " + soPurchasedStock + " cases, but " + req.getQuantity() + " cases were requested."
                ));
            }
            // NOTE: Per requirement, the stock count on products purchased from supplier by the SO
            // gets updated ONLY when the stock is delivered to the outlet and the outlet confirms delivery, not before that.
        }

        // For direct unrequested push or manual SET mode, update shop inventory immediately.
        // For dispatched outlet requisitions, shelf stock is replenished when outlet confirms delivery receipt.
        Optional<ShopInventory> invOpt = inventoryRepository.findByBranchIdAndProductId(outlet.getOutletId(), product.getProductId());
        int previousStock = invOpt.map(ShopInventory::getStockQuantity).orElse(0);
        int newStock = previousStock;

        if (isUnrequestedDirectSupply || "SET".equalsIgnoreCase(req.getMode())) {
            ShopInventory inventory;
            if (invOpt.isPresent()) {
                inventory = invOpt.get();
                if ("SET".equalsIgnoreCase(req.getMode())) {
                    newStock = req.getQuantity();
                } else {
                    newStock = previousStock + req.getQuantity();
                }
                inventory.setStockQuantity(newStock);
                inventory.setUpdatedDate(LocalDateTime.now());
            } else {
                newStock = req.getQuantity();
                inventory = new ShopInventory(outlet.getOutletId(), product.getProductId(), newStock);
            }

            inventoryRepository.save(inventory);
        }

        // Deduct supplied stock from supplier's district/depot inventory ONLY for direct unrequested push (outlet requisitions are deducted from SO buffer)
        if (isUnrequestedDirectSupply && sp != null) {
            Long targetDistId = (req.getDistrictId() != null && req.getDistrictId() > 0) ? req.getDistrictId() : sp.getPrimaryDistrictId();
            if (targetDistId != null) {
                districtInventoryRepository.findByDistrictIdAndProductId(targetDistId, product.getProductId()).ifPresent(di -> {
                    int remaining = Math.max(0, di.getCurrentStock() - req.getQuantity());
                    di.setCurrentStock(remaining);
                    districtInventoryRepository.save(di);
                });
            }
        }

        String dispatchRefCode = "DSP-" + System.currentTimeMillis();

        if (!isUnrequestedDirectSupply) {
            try {
                List<Map<String, Object>> rRows = jdbcTemplate.queryForList("SELECT requisition_code, sales_officer_id, unit_price, free_product_id, free_quantity FROM outlet_requisitions WHERE id = ?", req.getRequisitionId());
                BigDecimal finalUnitPrice = product.getOutletPrice() != null ? product.getOutletPrice() : (product.getBasePrice() != null ? product.getBasePrice() : BigDecimal.ZERO);
                if (!rRows.isEmpty()) {
                    if (rRows.get(0).get("requisition_code") != null) {
                        dispatchRefCode = rRows.get(0).get("requisition_code").toString();
                    } else {
                        dispatchRefCode = "REQ-OUT-" + req.getRequisitionId();
                    }
                    if (targetOfficer == null && rRows.get(0).get("sales_officer_id") != null) {
                        try {
                            Long soId = ((Number) rRows.get(0).get("sales_officer_id")).longValue();
                            targetOfficer = salesOfficerRepository.findById(soId).orElse(null);
                        } catch (Exception ignored) {}
                    }
                    if (rRows.get(0).get("unit_price") != null) {
                        try {
                            finalUnitPrice = new BigDecimal(rRows.get(0).get("unit_price").toString());
                        } catch (Exception ignored) {}
                    }
                }
                BigDecimal finalTotal = finalUnitPrice.multiply(BigDecimal.valueOf(req.getQuantity()));
                jdbcTemplate.update(
                    "UPDATE outlet_requisitions SET status = 'DISPATCHED', quantity = ?, unit_price = ?, total_amount = ?, updated_date = NOW() WHERE id = ?",
                    req.getQuantity(), finalUnitPrice, finalTotal, req.getRequisitionId()
                );

                // Update corresponding PSR order status to DISPATCHED
                try {
                    jdbcTemplate.update(
                        "UPDATE psr_orders SET status = 'DISPATCHED', updated_at = NOW() WHERE order_code = ? OR (outlet_id = ? AND product_id = ? AND status IN ('SUBMITTED_TO_SO', 'REQUESTED_FROM_SUPPLIER', 'APPROVED_BY_SO'))",
                        dispatchRefCode, outlet.getOutletId(), product.getProductId()
                    );
                } catch (Exception ex) {
                    System.err.println("[InventoryController] Failed to update psr_orders status: " + ex.getMessage());
                }

                // Deduct dispatched outlet supply value from SO-allocated supplier budget & sync wallet_balance
                if (sp != null && finalTotal.compareTo(BigDecimal.ZERO) > 0) {
                    try {
                        Long logSoId = targetOfficer != null ? targetOfficer.getId() : null;
                        int updatedRows = 0;
                        if (logSoId != null) {
                            updatedRows = jdbcTemplate.update(
                                "UPDATE so_supplier_budgets SET deducted_amount = COALESCE(deducted_amount, 0) + ?, updated_at = NOW() " +
                                "WHERE sales_officer_id = ? AND supplier_id = ?",
                                finalTotal, logSoId, sp.getId()
                            );
                        }
                        if (updatedRows == 0) {
                            List<Map<String, Object>> bRows = jdbcTemplate.queryForList(
                                "SELECT id, sales_officer_id FROM so_supplier_budgets WHERE supplier_id = ? " +
                                "ORDER BY GREATEST(COALESCE(allocated_budget, 0) - COALESCE(deducted_amount, 0), 0) DESC, id ASC",
                                sp.getId()
                            );
                            if (!bRows.isEmpty()) {
                                Long bId = ((Number) bRows.get(0).get("id")).longValue();
                                logSoId = bRows.get(0).get("sales_officer_id") != null ? ((Number) bRows.get(0).get("sales_officer_id")).longValue() : logSoId;
                                jdbcTemplate.update(
                                    "UPDATE so_supplier_budgets SET deducted_amount = COALESCE(deducted_amount, 0) + ?, updated_at = NOW() WHERE id = ?",
                                    finalTotal, bId
                                );
                            }
                        }
                        if (logSoId != null) {
                            String prodName = (product.getBrand() + " " + (product.getFlavorVariant() != null ? product.getFlavorVariant() : "")).trim();
                            jdbcTemplate.update(
                                "INSERT INTO so_budget_deduction_logs (sales_officer_id, supplier_id, deduction_type, reference_code, product_name, outlet_name, quantity, unit_rate, amount, status, created_at) " +
                                "VALUES (?, ?, 'OUTLET_DISPATCH', ?, ?, ?, ?, ?, ?, 'DISPATCHED', CURRENT_TIMESTAMP)",
                                logSoId, sp.getId(), dispatchRefCode, prodName, (outlet != null ? outlet.getOutletName() : "Outlet"), req.getQuantity(), finalUnitPrice, finalTotal
                            );
                        }
                        BigDecimal rem = jdbcTemplate.queryForObject(
                            "SELECT GREATEST(COALESCE(SUM(allocated_budget), 0) - COALESCE(SUM(deducted_amount), 0), 0) " +
                            "FROM so_supplier_budgets WHERE supplier_id = ?",
                            BigDecimal.class,
                            sp.getId()
                        );
                        if (rem != null) {
                            jdbcTemplate.update("UPDATE supplier_profiles SET wallet_balance = ?, updated_at = NOW() WHERE id = ?", rem, sp.getId());
                        }
                    } catch (Exception ignored) {}
                }

                // If unified trade package, also fulfill free bonus product
                if (!rRows.isEmpty() && rRows.get(0).get("free_product_id") != null && rRows.get(0).get("free_quantity") != null) {
                    try {
                        Long freePId = ((Number) rRows.get(0).get("free_product_id")).longValue();
                        int freeQ = ((Number) rRows.get(0).get("free_quantity")).intValue();
                        if (freePId > 0 && freeQ > 0) {
                            int freeBpc = productRepository.findById(freePId)
                                    .map(p -> p.getBottlesPerCase() != null && p.getBottlesPerCase() > 0 ? p.getBottlesPerCase() : 24)
                                    .orElse(24);
                            Long distIdForFree = (outlet != null && outlet.getDistrictId() != null) ? outlet.getDistrictId() : (sp != null ? sp.getPrimaryDistrictId() : 1L);
                            if (distIdForFree != null) {
                                districtInventoryRepository.findByDistrictIdAndProductId(distIdForFree, freePId).ifPresent(di -> {
                                    int curCases = di.getCurrentStock() != null ? di.getCurrentStock() : 0;
                                    int curLoose = di.getLooseBottles() != null ? di.getLooseBottles() : 0;
                                    long totalBottles = Math.max(0L, (long) curCases * freeBpc + curLoose - freeQ);
                                    di.setCurrentStock((int) (totalBottles / freeBpc));
                                    di.setLooseBottles((int) (totalBottles % freeBpc));
                                    districtInventoryRepository.save(di);
                                });
                            }
                            int freeCasesForShop = freeQ / freeBpc;
                            int freeLooseForShop = freeQ % freeBpc;
                            if (freeCasesForShop > 0 || freeLooseForShop > 0) {
                                Optional<ShopInventory> freeInvOpt = inventoryRepository.findByBranchIdAndProductId(outlet.getOutletId(), freePId);
                                ShopInventory freeInv;
                                if (freeInvOpt.isPresent()) {
                                    freeInv = freeInvOpt.get();
                                    int curCases = freeInv.getStockQuantity() != null ? freeInv.getStockQuantity() : 0;
                                    int curLoose = freeInv.getLooseBottles();
                                    long totalBtl = (long) curCases * freeBpc + curLoose + freeQ;
                                    freeInv.setStockQuantity((int) (totalBtl / freeBpc));
                                    freeInv.setLooseBottles((int) (totalBtl % freeBpc));
                                    freeInv.setUpdatedDate(LocalDateTime.now());
                                } else {
                                    freeInv = new ShopInventory(outlet.getOutletId(), freePId, freeCasesForShop);
                                    freeInv.setLooseBottles(freeLooseForShop);
                                    freeInv.setUpdatedDate(LocalDateTime.now());
                                }
                                inventoryRepository.save(freeInv);
                            }
                        }
                    } catch (Exception ex) {
                        System.err.println("[InventoryController] Free stock supply note: " + ex.getMessage());
                    }
                }
            } catch (Exception ignored) {}
        } else {
            // Auto-log direct unrequested shipment in deliveries ledger so the outlet has a permanent audit trail
            String directCode = "DSP-DIR-" + (100000 + new Random().nextInt(900000));
            dispatchRefCode = directCode;
            try {
                String note = (req.getNotes() != null && !req.getNotes().trim().isEmpty())
                        ? req.getNotes().trim()
                        : "Supplier proactive stock push (Unrequested by outlet)";

                BigDecimal unitPrice = product.getOutletPrice() != null ? product.getOutletPrice() : product.getBasePrice();
                BigDecimal totalAmount = unitPrice != null ? unitPrice.multiply(BigDecimal.valueOf(req.getQuantity())) : BigDecimal.ZERO;

                jdbcTemplate.update(
                    "INSERT INTO outlet_requisitions (requisition_code, outlet_id, product_id, product_name, quantity, unit_price, total_amount, urgency, status, outlet_remarks, admin_supplier_notes, created_date, updated_date) " +
                    "VALUES (?, ?, ?, ?, ?, ?, ?, 'DIRECT_SUPPLY', 'DISPATCHED', 'Direct Supplier Push (Unrequested)', ?, NOW(), NOW())",
                    directCode,
                    outlet.getOutletId(),
                    product.getProductId(),
                    product.getBrand() + " " + product.getFlavorVariant(),
                    req.getQuantity(),
                    unitPrice,
                    totalAmount,
                    note
                );
            } catch (Exception ignored) {}
        }

        // Calculate Supplier Profit when dispatching to outlet from SO purchased stock:
        // Supplier profit is calculated based on the product sold to the SO by the supplier vs the amount sold to the outlets
        BigDecimal productSoldToSoRate = product.getSupplierPrice() != null ? product.getSupplierPrice() : (product.getBasePrice() != null ? product.getBasePrice() : BigDecimal.valueOf(30));
        BigDecimal finalUnitPriceCalc = product.getOutletPrice() != null ? product.getOutletPrice() : (product.getBasePrice() != null ? product.getBasePrice() : BigDecimal.ZERO);
        BigDecimal outletSaleRate = (finalUnitPriceCalc.compareTo(BigDecimal.ZERO) > 0) ? finalUnitPriceCalc : (product.getOutletPrice() != null ? product.getOutletPrice() : productSoldToSoRate.multiply(BigDecimal.valueOf(1.15)));
        BigDecimal supplierProfitPerUnit = outletSaleRate.subtract(productSoldToSoRate);
        BigDecimal totalSupplierProfit = supplierProfitPerUnit.multiply(BigDecimal.valueOf(req.getQuantity()));

        // The SO does NOT receive profit - SO is assigned the target and has to achieve that target!
        BigDecimal soProfitEarned = BigDecimal.ZERO;
        BigDecimal soTotalCost = productSoldToSoRate.multiply(BigDecimal.valueOf(req.getQuantity()));
        BigDecimal soTotalRevenue = outletSaleRate.multiply(BigDecimal.valueOf(req.getQuantity()));

        if (targetOfficer != null) {
            try {
                List<Map<String, Object>> existingDist = jdbcTemplate.queryForList(
                    "SELECT id FROM sales_officer_distributions WHERE notes LIKE ?",
                    "%" + dispatchRefCode + "%"
                );
                if (existingDist.isEmpty()) {
                    jdbcTemplate.update(
                        "INSERT INTO sales_officer_distributions (sales_officer_id, outlet_id, product_id, quantity, cost_price, sale_price, total_cost, total_revenue, profit_earned, notes, distribution_date) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())",
                        targetOfficer.getId(), outlet.getOutletId(), product.getProductId(), req.getQuantity(),
                        productSoldToSoRate, outletSaleRate, soTotalCost, soTotalRevenue, soProfitEarned,
                        "Dispatched by Supplier from SO purchased stock to " + outlet.getOutletName() + " (" + dispatchRefCode + ")"
                    );
                }
            } catch (Exception ex) {
                System.err.println("[InventoryController] Failed to record sales_officer_distributions: " + ex.getMessage());
            }

            // Real-time notification for Sales Officer confirming stock dispatched to outlet by Supplier
            try {
                AppNotification soDispatchedNotif = new AppNotification();
                soDispatchedNotif.setRecipientRole("SALES_OFFICER");
                soDispatchedNotif.setRecipientUserId(targetOfficer.getUserId() != null ? targetOfficer.getUserId() : (100L + targetOfficer.getId()));
                soDispatchedNotif.setTitle("Stock Dispatched by Supplier to " + outlet.getOutletName());
                soDispatchedNotif.setMessage("Supplier has dispatched " + req.getQuantity() + " cases of " 
                        + product.getBrand() + " " + product.getFlavorVariant() 
                        + " to " + outlet.getOutletName() 
                        + " from your purchased stock towards your monthly target achievement.");
                soDispatchedNotif.setType("SUPPLIER_DISPATCHED_TO_OUTLET");
                soDispatchedNotif.setReferenceCode(dispatchRefCode);
                soDispatchedNotif.setReferenceId(targetOfficer.getId());
                notificationRepository.save(soDispatchedNotif);
            } catch (Exception ex) {
                System.err.println("[InventoryController] Failed to create Sales Officer dispatched notification: " + ex.getMessage());
            }

            // Create notification for Sales Officer confirming stock purchase and monthly budget deduction
            try {
                BigDecimal totalSpent = finalUnitPriceCalc.multiply(BigDecimal.valueOf(req.getQuantity()));
                AppNotification soNotif = new AppNotification();
                soNotif.setRecipientRole("SALES_OFFICER");
                soNotif.setRecipientUserId(targetOfficer.getUserId() != null ? targetOfficer.getUserId() : (100L + targetOfficer.getId()));
                soNotif.setTitle("Stock Purchase Confirmed by Supplier");
                soNotif.setMessage("Supplier approved and dispatched " + req.getQuantity() + " cases of " 
                        + product.getBrand() + " " + product.getFlavorVariant() + " @ ৳" + String.format(Locale.US, "%.2f", finalUnitPriceCalc.doubleValue()) 
                        + "/case. ৳" + String.format(Locale.US, "%.2f", totalSpent.doubleValue()) + " has been successfully purchased and deducted from your monthly budget target.");
                soNotif.setType("SALES_OFFICER_PURCHASE_CONFIRMED");
                soNotif.setReferenceCode(dispatchRefCode);
                soNotif.setReferenceId(targetOfficer.getId());
                notificationRepository.save(soNotif);
            } catch (Exception ex) {
                System.err.println("[InventoryController] Failed to create Sales Officer notification: " + ex.getMessage());
            }
        }

        // Notify PSR that Supplier has dispatched the order to outlet
        try {
            final String psrRefCode = dispatchRefCode;
            final String psrOutletName = outlet != null ? outlet.getOutletName() : "Outlet";
            final String psrBrandFlavor = product.getBrand() + " " + product.getFlavorVariant();
            final int psrDispatchQty = req.getQuantity();
            List<Map<String, Object>> psrList = jdbcTemplate.queryForList(
                "SELECT psr_id FROM psr_orders WHERE order_code = ? LIMIT 1", psrRefCode
            );
            if (!psrList.isEmpty() && psrList.get(0).get("psr_id") != null) {
                Long psrId = Long.parseLong(psrList.get(0).get("psr_id").toString());
                psrRepository.findById(psrId).ifPresent(p -> {
                    AppNotification psrNotif = new AppNotification();
                    psrNotif.setRecipientRole("PSR");
                    psrNotif.setRecipientUserId(p.getUserId() != null ? p.getUserId() : (200L + p.getId()));
                    psrNotif.setTitle("Order " + psrRefCode + " Dispatched by Supplier");
                    psrNotif.setMessage("Supplier has dispatched " + psrDispatchQty + " cases of " 
                            + psrBrandFlavor 
                            + " to " + psrOutletName + ".");
                    psrNotif.setType("SUPPLIER_DISPATCHED_TO_OUTLET");
                    psrNotif.setReferenceCode(psrRefCode);
                    psrNotif.setReferenceId(p.getId());
                    notificationRepository.save(psrNotif);
                });
            }
        } catch (Exception ignored) {}

        // Record Wholesale Transaction for Supplier (Tier 2: Supplier sells to Sales Officer at outlet_price)
        // RULE: The profit of the supplier gets updated ONLY when the outlet confirms the successful delivery of the product (in DeliveryController.confirmOutletReceipt).
        // For unrequested direct push, delivery is immediate so transaction is logged here.
        final String finalRefCode = dispatchRefCode;
        final SalesOfficer finalOfficer = targetOfficer;
        final Outlet finalOutlet = outlet;
        if (sp != null && isUnrequestedDirectSupply) {
            try {
                BigDecimal buyPrice = productSoldToSoRate;
                BigDecimal sellPrice = outletSaleRate;
                BigDecimal wholesaleTotal = sellPrice.multiply(BigDecimal.valueOf(req.getQuantity()));
                BigDecimal unitProfit = sellPrice.subtract(buyPrice);
                BigDecimal totalProfit = unitProfit.multiply(BigDecimal.valueOf(req.getQuantity()));
                BigDecimal supplierProfitCredited = totalProfit.compareTo(BigDecimal.ZERO) > 0 ? totalProfit : wholesaleTotal;

                String recipientDesc;
                if (finalOfficer != null) {
                    recipientDesc = "Sales Officer " + finalOfficer.getName() + " (" + finalOfficer.getOfficerCode() + ", Area: " + finalOfficer.getAssignedArea() + ")";
                } else if (finalOutlet.getArea() != null && !finalOutlet.getArea().trim().isEmpty()) {
                    List<SalesOfficer> officers = salesOfficerRepository.findBySupplierId(sp.getId());
                    SalesOfficer found = officers.stream()
                            .filter(so -> so.getAssignedArea().equalsIgnoreCase(finalOutlet.getArea().trim()))
                            .findFirst()
                            .orElse(null);
                    if (found != null) {
                        recipientDesc = "Sales Officer " + found.getName() + " (" + found.getOfficerCode() + ", Area: " + found.getAssignedArea() + ")";
                    } else {
                        recipientDesc = "Area Sales Officer (" + finalOutlet.getArea() + ")";
                    }
                } else {
                    recipientDesc = "Area Sales Officer (" + finalOutlet.getOutletName() + ")";
                }

                SupplierTransaction saleTx = new SupplierTransaction(
                    "TXN-OUT-" + System.currentTimeMillis() + "-" + (100 + new Random().nextInt(900)),
                    sp.getId(),
                    null,
                    null,
                    finalRefCode,
                    "OUTLET_SALE",
                    "CREDIT",
                    supplierProfitCredited,
                    "OUTLET_WHOLESALE",
                    String.format("Wholesale profit earned from outlet delivery of %d units of %s %s to %s @ ৳%.2f/unit. (SO buy rate: ৳%.2f, Supplier Profit: +৳%.2f)",
                        req.getQuantity(), product.getBrand(), product.getFlavorVariant(), recipientDesc,
                        sellPrice.doubleValue(), buyPrice.doubleValue(), totalProfit.doubleValue()),
                    "COMPLETED"
                );
                supplierTransactionRepository.saveAndFlush(saleTx);

                // Credit supplier wallet balance for earned wholesale delivery profit
                BigDecimal cur = sp.getWalletBalance() != null ? sp.getWalletBalance() : BigDecimal.ZERO;
                sp.setWalletBalance(cur.add(supplierProfitCredited));
                supplierProfileRepository.saveAndFlush(sp);
                try {
                    jdbcTemplate.update("UPDATE supplier_profiles SET wallet_balance = ?, updated_at = NOW() WHERE id = ?", sp.getWalletBalance(), sp.getId());
                } catch (Exception ignored) {}
            } catch (Exception ex) {
                // Ignore transaction audit logging error to preserve core supply flow
            }
        }

        // Recalculate total product stock
        Integer totalStock = inventoryRepository.getTotalStockByProductId(product.getProductId());
        if (totalStock == null) totalStock = newStock;

        Map<String, Object> result = new HashMap<>();
        result.put("success", true);
        result.put("message", "Successfully supplied " + req.getQuantity() + " units of " 
                + product.getBrand() + " " + product.getFlavorVariant() 
                + " to " + outlet.getOutletName());
        result.put("product_id", product.getProductId());
        result.put("product_name", product.getBrand() + " " + product.getFlavorVariant());
        result.put("outlet_id", outlet.getOutletId());
        result.put("outlet_name", outlet.getOutletName());
        result.put("location_address", outlet.getLocationAddress());
        result.put("supplied_amount", req.getQuantity());
        result.put("previous_outlet_stock", previousStock);
        result.put("current_outlet_stock", newStock);
        result.put("total_product_stock", totalStock);
        result.put("timestamp", LocalDateTime.now().toString());

        if (targetOfficer != null) {
            result.put("sales_officer_id", targetOfficer.getId());
            result.put("sales_officer_user_id", targetOfficer.getUserId());
            result.put("sales_officer_name", targetOfficer.getName());
            BigDecimal finalUnitPrice = product.getOutletPrice() != null ? product.getOutletPrice() : (product.getBasePrice() != null ? product.getBasePrice() : BigDecimal.ZERO);
            result.put("final_unit_price", finalUnitPrice);
            result.put("final_total_amount", finalUnitPrice.multiply(BigDecimal.valueOf(req.getQuantity())));
            result.put("profit_earned", soProfitEarned);
            result.put("reference_code", dispatchRefCode);
        }

        return ResponseEntity.ok(result);
        } catch (Exception ex) {
            System.err.println("[InventoryController Error] supplyStockToOutlet failed: " + ex.getMessage());
            ex.printStackTrace();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(ApiResponse.fail("Failed to dispatch inventory: " + ex.getMessage()));
        }
    }

    /**
     * Stock distribution view across all products and database outlets for Superadmin and Supplier
     */
    @GetMapping("/distribution")
    public ResponseEntity<List<Map<String, Object>>> getStockDistribution() {
        List<Product> products = productRepository.findAll();
        List<Outlet> outlets = outletRepository.findAll();
        List<ShopInventory> allShopInvs = inventoryRepository.findAll();
        Map<String, ShopInventory> invMap = new HashMap<>();
        for (ShopInventory si : allShopInvs) {
            invMap.put(si.getBranchId() + "_" + si.getProductId(), si);
        }
        List<Map<String, Object>> response = new ArrayList<>();

        for (Product p : products) {
            Map<String, Object> prodMap = new HashMap<>();
            prodMap.put("product_id", p.getProductId());
            prodMap.put("brand", p.getBrand());
            prodMap.put("flavor_variant", p.getFlavorVariant());
            prodMap.put("sku", p.getSku());
            prodMap.put("base_price", p.getBasePrice());
            prodMap.put("supplier_price", p.getSupplierPrice() != null ? p.getSupplierPrice() : p.getBasePrice());
            prodMap.put("outlet_price", p.getOutletPrice() != null ? p.getOutletPrice() : p.getBasePrice());
            prodMap.put("retail_price", p.getRetailPrice() != null ? p.getRetailPrice() : p.getBasePrice());
            prodMap.put("image_url", p.getImageUrl());
            prodMap.put("expiry_date", p.getExpiryDate() != null ? p.getExpiryDate().toString() : null);

            List<Map<String, Object>> outletAllocations = new ArrayList<>();
            int totalStock = 0;

            for (Outlet o : outlets) {
                ShopInventory si = invMap.get(o.getOutletId() + "_" + p.getProductId());
                int stock = si != null ? si.getStockQuantity() : 0;
                totalStock += stock;

                Map<String, Object> outMap = new HashMap<>();
                outMap.put("outlet_id", o.getOutletId());
                outMap.put("outlet_name", o.getOutletName());
                outMap.put("location_address", o.getLocationAddress());
                outMap.put("contact_phone", o.getContactPhone());
                outMap.put("stock_quantity", stock);
                outMap.put("status", o.getStatus());
                outMap.put("last_updated", (si != null && si.getUpdatedDate() != null) ? si.getUpdatedDate().toString() : "N/A");
                outletAllocations.add(outMap);
            }

            prodMap.put("total_stock", totalStock);
            prodMap.put("outlet_allocations", outletAllocations);
            response.add(prodMap);
        }

        return ResponseEntity.ok(response);
    }

    /**
     * Get real-time inventory and stats for a specific outlet branch
     */
    @GetMapping("/outlet/{outletId}")
    public ResponseEntity<?> getOutletInventory(@PathVariable Long outletId) {
        Optional<Outlet> outletOpt = outletRepository.findById(outletId);
        if (outletOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Outlet not found"));
        }
        Outlet outlet = outletOpt.get();

        List<Product> products = productRepository.findAll();
        List<ShopInventory> outletInvs = inventoryRepository.findByBranchId(outletId);
        Map<Long, ShopInventory> invMap = new HashMap<>();
        for (ShopInventory si : outletInvs) {
            invMap.put(si.getProductId(), si);
        }

        Long distId = outlet.getDistrictId() != null ? outlet.getDistrictId() : 1L;
        List<DistrictProductPricing> distPricing = districtProductPricingRepository.findByDistrictId(distId);
        Map<Long, DistrictProductPricing> pricingMap = distPricing.stream()
                .collect(Collectors.toMap(DistrictProductPricing::getProductId, dp -> dp, (a, b) -> a));

        List<Map<String, Object>> productList = new ArrayList<>();
        int totalUnits = 0;
        int lowStockCount = 0;
        int outOfStockCount = 0;

        for (Product p : products) {
            ShopInventory si = invMap.get(p.getProductId());
            int stock = si != null ? si.getStockQuantity() : 0;
            int looseBottles = si != null ? si.getLooseBottles() : 0;
            int bpc = (p.getBottlesPerCase() != null && p.getBottlesPerCase() > 0) ? p.getBottlesPerCase() : 24;
            int totalBottles = Math.max(0, stock * bpc + looseBottles);
            totalUnits += stock;
            if (stock <= 15 && looseBottles == 0) lowStockCount++;
            else if (stock <= 15 && looseBottles > 0) lowStockCount++;
            if (stock == 0 && looseBottles == 0) outOfStockCount++;

            DistrictProductPricing dpp = pricingMap.get(p.getProductId());
            BigDecimal supPrice = (dpp != null && dpp.getSupplierPrice() != null) ? dpp.getSupplierPrice() : (p.getSupplierPrice() != null ? p.getSupplierPrice() : p.getBasePrice());
            BigDecimal outPrice = (dpp != null && dpp.getOutletPrice() != null) ? dpp.getOutletPrice() : (p.getOutletPrice() != null ? p.getOutletPrice() : (p.getBasePrice() != null ? p.getBasePrice().multiply(BigDecimal.valueOf(1.15)).setScale(2, java.math.RoundingMode.HALF_UP) : BigDecimal.valueOf(30)));
            BigDecimal retPrice = (dpp != null && dpp.getRetailPrice() != null) ? dpp.getRetailPrice() : (p.getRetailPrice() != null ? p.getRetailPrice() : (p.getBasePrice() != null ? p.getBasePrice().multiply(BigDecimal.valueOf(1.32)).setScale(2, java.math.RoundingMode.HALF_UP) : BigDecimal.valueOf(35)));

            Map<String, Object> pMap = new HashMap<>();
            pMap.put("product_id", p.getProductId());
            pMap.put("brand", p.getBrand());
            pMap.put("flavor_variant", p.getFlavorVariant());
            pMap.put("packaging", p.getPackaging());
            pMap.put("size_volume", p.getSizeVolume());
            pMap.put("sku", p.getSku());
            pMap.put("base_price", supPrice);
            pMap.put("supplier_price", supPrice);
            pMap.put("outlet_price", outPrice);
            pMap.put("retail_price", retPrice);
            pMap.put("category", p.getCategory());
            pMap.put("image_url", p.getImageUrl());
            pMap.put("stock_quantity", stock);
            pMap.put("loose_bottles", looseBottles);
            pMap.put("bottles_per_case", bpc);
            pMap.put("total_bottles", totalBottles);
            pMap.put("in_stock", stock > 0 || looseBottles > 0);
            pMap.put("status", (stock == 0 && looseBottles == 0) ? "OUT_OF_STOCK" : (stock <= 15 ? "LOW_STOCK" : "IN_STOCK"));
            pMap.put("last_updated", (si != null && si.getUpdatedDate() != null) ? si.getUpdatedDate().toString() : null);
            productList.add(pMap);
        }

        // Today's sales summary for this outlet
        double todaySalesRevenue = 0.0;
        int todaySalesCount = 0;
        try {
            Map<String, Object> salesSummary = jdbcTemplate.queryForMap(
                "SELECT COALESCE(SUM(total_amount), 0) AS total_revenue, COUNT(*) AS count " +
                "FROM outlet_sales WHERE outlet_id = ? AND DATE(sale_date) = CURDATE()",
                outletId
            );
            if (salesSummary.get("total_revenue") != null) {
                todaySalesRevenue = ((Number) salesSummary.get("total_revenue")).doubleValue();
            }
            if (salesSummary.get("count") != null) {
                todaySalesCount = ((Number) salesSummary.get("count")).intValue();
            }
        } catch (Exception ignored) {}

        Map<String, Object> kpi = new HashMap<>();
        kpi.put("total_products", products.size());
        kpi.put("total_stock_units", totalUnits);
        kpi.put("low_stock_count", lowStockCount);
        kpi.put("out_of_stock_count", outOfStockCount);
        kpi.put("today_sales_revenue", todaySalesRevenue);
        kpi.put("today_sales_count", todaySalesCount);

        // Resolve and enrich assigned Pre-Sales Officer for this outlet
        PreSalesOfficer assignedPsr = null;
        if (outlet.getAssignedPsrId() != null) {
            assignedPsr = psrRepository.findById(outlet.getAssignedPsrId()).orElse(null);
        }
        if (assignedPsr == null && outlet.getSubRoute() != null && !outlet.getSubRoute().trim().isEmpty()) {
            assignedPsr = psrRepository.findAll().stream()
                    .filter(p -> p.getSubRoute() != null && p.getSubRoute().equalsIgnoreCase(outlet.getSubRoute()))
                    .findFirst().orElse(null);
        }
        if (assignedPsr == null && outlet.getArea() != null) {
            assignedPsr = psrRepository.findAll().stream()
                    .filter(p -> p.getAssignedArea() != null && p.getAssignedArea().equalsIgnoreCase(outlet.getArea()))
                    .findFirst().orElse(null);
        }
        if (assignedPsr == null && outlet.getDistrictId() != null) {
            assignedPsr = psrRepository.findAll().stream()
                    .filter(p -> {
                        if (p.getSalesOfficerId() != null) {
                            SalesOfficer so = salesOfficerRepository.findById(p.getSalesOfficerId()).orElse(null);
                            if (so != null && outlet.getDistrictId().equals(so.getDistrictId())) return true;
                        }
                        return false;
                    })
                    .findFirst().orElse(null);
        }
        if (assignedPsr == null) {
            List<PreSalesOfficer> allPsrs = psrRepository.findAll();
            if (!allPsrs.isEmpty()) {
                assignedPsr = allPsrs.get(0);
                outlet.setAssignedPsrId(assignedPsr.getId());
                outlet.setSubRoute(assignedPsr.getSubRoute());
                try {
                    outletRepository.save(outlet);
                } catch (Exception ignored) {}
            }
        }

        if (assignedPsr != null) {
            outlet.setAssignedPsrName(assignedPsr.getName());
            outlet.setAssignedPsrCode(assignedPsr.getPsrCode());
            outlet.setAssignedPsrPhone(assignedPsr.getPhone());
        }

        Map<String, Object> res = new HashMap<>();
        res.put("outlet", outlet);
        if (assignedPsr != null) {
            Map<String, Object> psrMap = new HashMap<>();
            psrMap.put("id", assignedPsr.getId());
            psrMap.put("name", assignedPsr.getName());
            psrMap.put("code", assignedPsr.getPsrCode());
            psrMap.put("phone", assignedPsr.getPhone());
            psrMap.put("email", assignedPsr.getEmail());
            psrMap.put("sub_route", assignedPsr.getSubRoute());
            psrMap.put("sales_officer_id", assignedPsr.getSalesOfficerId());
            res.put("pre_sales_officer", psrMap);
        }
        res.put("products", productList);
        res.put("kpi", kpi);

        return ResponseEntity.ok(res);
    }

    /**
     * Outlet records customer sale of beverages (Point of Sale checkout)
     */
    @PostMapping("/outlet/{outletId}/sell")
    public ResponseEntity<?> recordOutletSale(@PathVariable Long outletId, @RequestBody Map<String, Object> req) {
        if (!req.containsKey("product_id") || req.get("product_id") == null) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Product ID is required."));
        }
        Long productId = Long.parseLong(req.get("product_id").toString());
        int qty = 1;
        if (req.containsKey("quantity") && req.get("quantity") != null) {
            qty = Integer.parseInt(req.get("quantity").toString());
        }
        if (qty <= 0) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Quantity must be greater than 0."));
        }

        Optional<Outlet> outletOpt = outletRepository.findById(outletId);
        if (outletOpt.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Outlet not found."));
        Outlet outlet = outletOpt.get();

        Optional<Product> prodOpt = productRepository.findById(productId);
        if (prodOpt.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Product not found."));
        Product product = prodOpt.get();

        var invOpt = inventoryRepository.findByBranchIdAndProductId(outletId, productId);
        int currentStock = invOpt.map(ShopInventory::getStockQuantity).orElse(0);

        if (currentStock < qty) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Insufficient shelf stock! Available: " + currentStock + " units, Requested to sell: " + qty));
        }

        int newStock = currentStock - qty;
        ShopInventory inv;
        if (invOpt.isPresent()) {
            inv = invOpt.get();
            inv.setStockQuantity(newStock);
            inv.setUpdatedDate(LocalDateTime.now());
        } else {
            inv = new ShopInventory(outletId, productId, newStock);
        }
        inventoryRepository.save(inv);

        // Calculate pricing - Tier 3: Outlet sells to customer at retail_price (MRP for this outlet's district)
        Long distId = outlet.getDistrictId() != null ? outlet.getDistrictId() : 1L;
        Optional<DistrictProductPricing> dpp = districtProductPricingRepository.findByDistrictIdAndProductId(distId, productId);
        BigDecimal unitPrice = dpp.map(DistrictProductPricing::getRetailPrice)
                .orElse(product.getRetailPrice() != null ? product.getRetailPrice() : (product.getBasePrice() != null ? product.getBasePrice() : BigDecimal.valueOf(25.0)));
        BigDecimal totalAmount = unitPrice.multiply(BigDecimal.valueOf(qty));
        String paymentMethod = req.getOrDefault("payment_method", "Cash").toString();
        String customerNotes = req.getOrDefault("customer_notes", "").toString();
        String saleCode = "SL-" + System.currentTimeMillis();
        String prodName = product.getBrand() + " " + product.getFlavorVariant();

        try {
            jdbcTemplate.update(
                "INSERT INTO outlet_sales (sale_code, outlet_id, product_id, product_name, quantity, unit_price, total_amount, payment_method, customer_notes, sale_date) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())",
                saleCode, outletId, productId, prodName, qty, unitPrice, totalAmount, paymentMethod, customerNotes
            );
        } catch (Exception e) {
            System.err.println("[InventoryController] Failed to insert into outlet_sales: " + e.getMessage());
        }

        // Notify Outlet in real time of new customer sale
        try {
            com.fizzdrop.entity.AppNotification saleNotif = new com.fizzdrop.entity.AppNotification();
            saleNotif.setRecipientRole("OUTLET");
            saleNotif.setTitle("New Customer Order: " + prodName);
            saleNotif.setMessage("Customer ordered " + qty + " units of " + prodName + " for ৳" + totalAmount + " (" + paymentMethod + "). Shelf stock & revenue updated!");
            saleNotif.setType("APPROVED");
            saleNotif.setReferenceCode(saleCode);
            saleNotif.setReferenceId(outletId);
            notificationRepository.save(saleNotif);
        } catch (Exception ignored) {}

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("message", "Sale recorded successfully!");
        res.put("sale_code", saleCode);
        res.put("product_name", prodName);
        res.put("quantity_sold", qty);
        res.put("unit_price", unitPrice);
        res.put("total_amount", totalAmount);
        res.put("payment_method", paymentMethod);
        res.put("previous_stock", currentStock);
        res.put("remaining_stock", newStock);
        res.put("outlet_name", outlet.getOutletName());
        res.put("timestamp", LocalDateTime.now().toString());

        return ResponseEntity.ok(res);
    }

    /**
     * Get recent sales transactions for this outlet
     */
    @GetMapping("/outlet/{outletId}/sales")
    public ResponseEntity<?> getOutletSalesHistory(@PathVariable Long outletId) {
        try {
            List<Map<String, Object>> sales = jdbcTemplate.queryForList(
                "SELECT id, sale_code, outlet_id, product_id, product_name, quantity, unit_price, total_amount, payment_method, customer_notes, sale_date " +
                "FROM outlet_sales WHERE outlet_id = ? ORDER BY sale_date DESC LIMIT 50",
                outletId
            );
            return ResponseEntity.ok(sales);
        } catch (Exception e) {
            return ResponseEntity.ok(Collections.emptyList());
        }
    }

    /**
     * Outlet manager adjusts or counts stock
     */
    @PostMapping("/outlet/{outletId}/adjust")
    public ResponseEntity<?> adjustOutletStock(@PathVariable Long outletId, @RequestBody Map<String, Object> req) {
        if (!req.containsKey("product_id") || req.get("product_id") == null) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Product ID is required."));
        }
        Long productId = Long.parseLong(req.get("product_id").toString());
        int newStock = 0;
        if (req.containsKey("quantity") && req.get("quantity") != null) {
            newStock = Math.max(0, Integer.parseInt(req.get("quantity").toString()));
        }

        var invOpt = inventoryRepository.findByBranchIdAndProductId(outletId, productId);
        ShopInventory inv;
        if (invOpt.isPresent()) {
            inv = invOpt.get();
            inv.setStockQuantity(newStock);
            inv.setUpdatedDate(LocalDateTime.now());
        } else {
            inv = new ShopInventory(outletId, productId, newStock);
        }
        inventoryRepository.save(inv);

        return ResponseEntity.ok(Map.of("success", true, "message", "Stock count updated to " + newStock, "new_stock", newStock));
    }

    /**
     * Outlet requests stock requisition via designated Route Pre-Sales Officer (PSR)
     * Direct connection to Sales Officer is removed - Outlet deals exclusively with PSR.
     */
    @PostMapping("/outlet/{outletId}/requisitions")
    @Transactional
    public ResponseEntity<?> createOutletRequisition(@PathVariable Long outletId, @RequestBody Map<String, Object> req) {
        // Support both multi-product bulk "items" array and single { product_id, quantity }
        List<Map<String, Object>> rawItems = new ArrayList<>();
        if (req.get("items") instanceof List<?>) {
            for (Object obj : (List<?>) req.get("items")) {
                if (obj instanceof Map<?, ?>) {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> m = (Map<String, Object>) obj;
                    rawItems.add(m);
                }
            }
        }
        if (rawItems.isEmpty() && req.containsKey("product_id") && req.get("product_id") != null) {
            Map<String, Object> single = new HashMap<>();
            single.put("product_id", req.get("product_id"));
            single.put("quantity", req.getOrDefault("quantity", 50));
            rawItems.add(single);
        }
        if (rawItems.isEmpty()) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("At least one Product ID and quantity is required."));
        }

        String urgency = req.getOrDefault("urgency", "NORMAL").toString();
        String remarks = req.getOrDefault("remarks", "").toString();

        Optional<Outlet> outletOpt = outletRepository.findById(outletId);
        if (outletOpt.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Outlet not found."));
        Outlet outlet = outletOpt.get();

        String baseReqCode = "OUT-REQ-" + (System.currentTimeMillis() % 1000000);
        Long distId = outlet.getDistrictId() != null ? outlet.getDistrictId() : 1L;

        // Resolve assigned Pre-Sales Officer
        PreSalesOfficer assignedPsr = null;
        if (outlet.getAssignedPsrId() != null) {
            assignedPsr = psrRepository.findById(outlet.getAssignedPsrId()).orElse(null);
        }
        if (assignedPsr == null && outlet.getSubRoute() != null && !outlet.getSubRoute().trim().isEmpty()) {
            assignedPsr = psrRepository.findAll().stream()
                    .filter(p -> p.getSubRoute() != null && p.getSubRoute().equalsIgnoreCase(outlet.getSubRoute()))
                    .findFirst().orElse(null);
        }
        if (assignedPsr == null && outlet.getArea() != null) {
            assignedPsr = psrRepository.findAll().stream()
                    .filter(p -> p.getAssignedArea() != null && p.getAssignedArea().equalsIgnoreCase(outlet.getArea()))
                    .findFirst().orElse(null);
        }
        if (assignedPsr == null && outlet.getDistrictId() != null) {
            assignedPsr = psrRepository.findAll().stream()
                    .filter(p -> {
                        if (p.getSalesOfficerId() != null) {
                            SalesOfficer so = salesOfficerRepository.findById(p.getSalesOfficerId()).orElse(null);
                            if (so != null && outlet.getDistrictId().equals(so.getDistrictId())) return true;
                        }
                        return false;
                    })
                    .findFirst().orElse(null);
        }
        if (assignedPsr == null) {
            List<PreSalesOfficer> allPsrs = psrRepository.findAll();
            if (!allPsrs.isEmpty()) {
                assignedPsr = allPsrs.get(0);
                outlet.setAssignedPsrId(assignedPsr.getId());
                outlet.setSubRoute(assignedPsr.getSubRoute());
                try {
                    outletRepository.save(outlet);
                } catch (Exception ignored) {}
            }
        }

        String psrName = assignedPsr != null ? assignedPsr.getName() : "Route Pre-Sales Officer";
        Long psrId = assignedPsr != null ? assignedPsr.getId() : 1L;
        Long soId = assignedPsr != null ? assignedPsr.getSalesOfficerId() : 1L;
        String subRoute = assignedPsr != null && assignedPsr.getSubRoute() != null ? assignedPsr.getSubRoute() : (outlet.getSubRoute() != null ? outlet.getSubRoute() : "Route-Default");

        Long psrSupplierId = (assignedPsr != null && assignedPsr.getSupplierId() != null) ? assignedPsr.getSupplierId() : null;
        String psrSupplierName = (assignedPsr != null && assignedPsr.getSupplierName() != null) ? assignedPsr.getSupplierName() : null;
        if (psrSupplierId == null && assignedPsr != null && assignedPsr.getSalesOfficerId() != null) {
            SalesOfficer so = salesOfficerRepository.findById(assignedPsr.getSalesOfficerId()).orElse(null);
            if (so != null && so.getSupplierId() != null) {
                psrSupplierId = so.getSupplierId();
                SupplierProfile sp = supplierProfileRepository.findById(psrSupplierId).orElse(null);
                if (sp != null) psrSupplierName = sp.getBusinessName();
            }
        }
        if (psrSupplierId == null) psrSupplierId = 1L;
        if (psrSupplierName == null) psrSupplierName = "Dhaka Metropolitan & Central Beverage Logistics Hub";

        int totalQtySum = 0;
        BigDecimal grandTotalAmount = BigDecimal.ZERO;
        List<String> itemSummaries = new ArrayList<>();

        for (int idx = 0; idx < rawItems.size(); idx++) {
            Map<String, Object> item = rawItems.get(idx);
            Long productId = Long.parseLong(item.get("product_id").toString());
            int qty = item.get("quantity") != null ? Integer.parseInt(item.get("quantity").toString()) : 50;
            if (qty <= 0) continue;

            Optional<Product> prodOpt = productRepository.findById(productId);
            if (prodOpt.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Product not found: " + productId));
            Product product = prodOpt.get();

            String reqCode = rawItems.size() == 1 ? baseReqCode : (baseReqCode + "-" + (idx + 1));
            String prodName = product.getBrand() + " " + product.getFlavorVariant();

            Optional<DistrictProductPricing> dpp = districtProductPricingRepository.findByDistrictIdAndProductId(distId, productId);
            BigDecimal unitPrice = dpp.map(DistrictProductPricing::getOutletPrice)
                    .orElse(product.getOutletPrice() != null ? product.getOutletPrice() : product.getBasePrice());
            BigDecimal totalAmount = unitPrice != null ? unitPrice.multiply(BigDecimal.valueOf(qty)) : BigDecimal.ZERO;

            // 1. Insert into psr_orders table (exclusive order channel)
            try {
                jdbcTemplate.update(
                    "INSERT INTO psr_orders (order_code, psr_id, psr_name, sales_officer_id, outlet_id, outlet_name, sub_route, product_id, product_name, quantity, unit_price, total_amount, urgency, status, outlet_remarks, psr_notes, supplier_id, supplier_name, created_at, updated_at) " +
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED_TO_PSR', ?, ?, ?, ?, NOW(), NOW())",
                    reqCode, psrId, psrName, soId, outletId, outlet.getOutletName(), subRoute, productId, prodName, qty, unitPrice, totalAmount, urgency, remarks, "Direct restock order from outlet branch", psrSupplierId, psrSupplierName
                );
            } catch (Exception e) {
                System.err.println("[InventoryController] Failed to insert psr_orders: " + e.getMessage());
            }

            // 2. Also keep in outlet_requisitions for ledger compatibility
            try {
                jdbcTemplate.update(
                    "INSERT INTO outlet_requisitions (requisition_code, outlet_id, product_id, product_name, quantity, unit_price, total_amount, urgency, status, outlet_remarks, admin_supplier_notes, sales_officer_id, supplier_id, created_date, updated_date) " +
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_PSR', ?, ?, ?, ?, NOW(), NOW())",
                    reqCode, outletId, productId, prodName, qty, unitPrice, totalAmount, urgency, remarks, "Assigned to PSR: " + psrName + " (" + (assignedPsr != null ? assignedPsr.getPsrCode() : "PSR") + ")", soId, psrSupplierId
                );
            } catch (Exception ignored) {}

            totalQtySum += qty;
            grandTotalAmount = grandTotalAmount.add(totalAmount);
            itemSummaries.add(prodName + " ×" + qty);
        }

        if (totalQtySum <= 0) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Please provide a valid order quantity (> 0)."));
        }

        String joinedSummary = String.join(", ", itemSummaries);

        // 3. Send ONE single Notification to Pre-Sales Officer (PSR)
        if (assignedPsr != null) {
            try {
                Long psrUserId = assignedPsr.getUserId() != null ? assignedPsr.getUserId() : (200L + assignedPsr.getId());
                AppNotification psrNotif = new AppNotification();
                psrNotif.setRecipientRole("PSR");
                psrNotif.setRecipientUserId(psrUserId);
                psrNotif.setTitle(rawItems.size() > 1
                        ? "New Bulk Restock Order (" + itemSummaries.size() + " Products) from " + outlet.getOutletName()
                        : "New Restock Order from " + outlet.getOutletName());
                psrNotif.setMessage("Outlet " + outlet.getOutletName() + " on route " + subRoute + " placed an order for " + totalQtySum + " cases (" + joinedSummary + ") (৳" + grandTotalAmount + ").");
                psrNotif.setType("OUTLET_ORDER_TO_PSR");
                psrNotif.setReferenceCode(baseReqCode);
                psrNotif.setReferenceId(assignedPsr.getId());
                notificationRepository.save(psrNotif);
            } catch (Exception ignored) {}
        }

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("message", "Order " + baseReqCode + " (" + itemSummaries.size() + " product(s), " + totalQtySum + " cases) placed with Route Pre-Sales Officer " + psrName + "!");
        res.put("requisition_code", baseReqCode);
        res.put("outlet_name", outlet.getOutletName());
        res.put("product_name", joinedSummary);
        res.put("quantity", totalQtySum);
        res.put("items_count", itemSummaries.size());
        res.put("urgency", urgency);
        res.put("psr_name", psrName);
        res.put("psr_code", assignedPsr != null ? assignedPsr.getPsrCode() : null);
        res.put("psr_id", psrId);
        res.put("psr_user_id", assignedPsr != null ? (assignedPsr.getUserId() != null ? assignedPsr.getUserId() : (200L + assignedPsr.getId())) : 209L);
        res.put("sub_route", subRoute);

        return ResponseEntity.ok(res);
    }

    /**
     * Get outlet requisitions history
     */
    @GetMapping("/outlet/{outletId}/requisitions")
    public ResponseEntity<?> getOutletRequisitions(@PathVariable Long outletId) {
        try {
            List<Map<String, Object>> reqs = jdbcTemplate.queryForList(
                "SELECT id, requisition_code, outlet_id, product_id, product_name, quantity, urgency, status, outlet_remarks, admin_supplier_notes, created_date, updated_date " +
                "FROM outlet_requisitions WHERE outlet_id = ? ORDER BY created_date DESC LIMIT 50",
                outletId
            );

            // Fetch recent dispatches for this outlet to correlate live tracking & delivery progression
            List<Map<String, Object>> dispatches = jdbcTemplate.queryForList(
                "SELECT d.id, d.dispatch_code, d.status as dispatch_status, d.boarded_at, d.ride_started_at, d.delivered_at, d.items_json, " +
                "t.vehicle_registration_no, t.driver_name, t.driver_phone, d.sub_route " +
                "FROM supplier_delivery_dispatches d " +
                "LEFT JOIN supplier_delivery_teams t ON d.delivery_team_id = t.id " +
                "WHERE d.items_json LIKE CONCAT('%\"outlet_id\":', ?, '%') " +
                "ORDER BY d.id DESC LIMIT 20",
                outletId
            );

            List<Map<String, Object>> enriched = new ArrayList<>();
            for (Map<String, Object> r : reqs) {
                Map<String, Object> row = new HashMap<>(r);
                Long rId = ((Number) r.get("id")).longValue();
                String rCode = r.get("requisition_code") != null ? r.get("requisition_code").toString() : "";

                for (Map<String, Object> disp : dispatches) {
                    if (disp.get("items_json") != null) {
                        String itemsStr = disp.get("items_json").toString();
                        if (itemsStr.contains("\"requisition_id\":" + rId) || (!rCode.isEmpty() && itemsStr.contains(rCode))) {
                            String dStatus = (String) disp.get("dispatch_status");
                            String regNo = (String) disp.get("vehicle_registration_no");
                            String driver = (String) disp.get("driver_name");
                            String phone = (String) disp.get("driver_phone");

                            row.put("dispatch_id", disp.get("id"));
                            row.put("dispatch_code", disp.get("dispatch_code"));
                            row.put("vehicle_registration_no", regNo);
                            row.put("driver_name", driver);
                            row.put("driver_phone", phone);
                            row.put("sub_route", disp.get("sub_route"));
                            row.put("boarded_at", disp.get("boarded_at"));
                            row.put("ride_started_at", disp.get("ride_started_at"));

                            String currentRStatus = String.valueOf(r.get("status"));
                            if (!"COMPLETED".equalsIgnoreCase(currentRStatus) && !currentRStatus.toUpperCase().startsWith("CANCEL")) {
                                if ("IN_TRANSIT".equalsIgnoreCase(dStatus)) {
                                    row.put("status", "IN_TRANSIT");
                                    row.put("admin_supplier_notes", "On the way to outlet via " + (regNo != null ? regNo : "Truck") + " (Driver: " + (driver != null ? driver : "Assigned") + ")");
                                } else if ("BOARDED".equalsIgnoreCase(dStatus)) {
                                    row.put("status", "BOARDED");
                                    row.put("admin_supplier_notes", "Verified & Boarded on truck " + (regNo != null ? regNo : "Truck") + " (Driver: " + (driver != null ? driver : "Assigned") + ")");
                                } else if ("DELIVERED".equalsIgnoreCase(dStatus)) {
                                    row.put("status", "DELIVERED");
                                }
                            }
                            break;
                        }
                    }
                }
                enriched.add(row);
            }

            return ResponseEntity.ok(enriched);
        } catch (Exception e) {
            return ResponseEntity.ok(Collections.emptyList());
        }
    }

    /**
     * Helper to get live purchased buffer stock of a product held by a Sales Officer
     */
    public int getSalesOfficerPurchasedStock(Long salesOfficerId, Long productId) {
        if (salesOfficerId == null || productId == null) return 0;
        try {
            List<Integer> list = jdbcTemplate.query(
                "SELECT current_stock FROM sales_officer_inventory WHERE sales_officer_id = ? AND product_id = ?",
                (rs, rowNum) -> rs.getInt("current_stock"),
                salesOfficerId, productId
            );
            if (!list.isEmpty()) {
                return Math.max(0, list.get(0));
            }
            // Fallback / sync from outlet_requisitions (purchased via SO-REQ) minus distributions to outlets
            Integer purchased = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(quantity), 0) FROM outlet_requisitions " +
                "WHERE sales_officer_id = ? AND product_id = ? AND requisition_code LIKE 'SO-REQ-%' AND status IN ('DISPATCHED', 'COMPLETED')",
                Integer.class, salesOfficerId, productId
            );
            Integer distributed = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(quantity), 0) FROM outlet_requisitions " +
                "WHERE sales_officer_id = ? AND product_id = ? AND requisition_code NOT LIKE 'SO-REQ-%' AND status = 'COMPLETED'",
                Integer.class, salesOfficerId, productId
            );
            int p = (purchased != null) ? purchased : 0;
            int d = (distributed != null) ? distributed : 0;
            int remaining = Math.max(0, p - d);

            if (p > 0) {
                int upd = jdbcTemplate.update(
                    "UPDATE sales_officer_inventory SET current_stock = ?, total_purchased = ?, total_distributed = ?, updated_at = CURRENT_TIMESTAMP " +
                    "WHERE sales_officer_id = ? AND product_id = ?",
                    remaining, p, d, salesOfficerId, productId
                );
                if (upd == 0) {
                    jdbcTemplate.update(
                        "INSERT INTO sales_officer_inventory (sales_officer_id, product_id, current_stock, total_purchased, total_distributed, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)",
                        salesOfficerId, productId, remaining, p, d
                    );
                }
            }
            return remaining;
        } catch (Exception e) {
            return 0;
        }
    }

    /**
     * Get all incoming outlet requisitions for regional supplier with live available depot stock
     */
    @GetMapping("/supplier/outlet-requisitions")
    public ResponseEntity<?> getSupplierOutletRequisitions(@RequestParam(required = false) Long userId) {
        Long resolvedUserId = (userId != null && userId > 0) ? userId : 4L;
        SupplierProfile sp = supplierProfileRepository.findByUserId(resolvedUserId).orElse(null);
        if (sp == null) {
            List<SupplierProfile> all = supplierProfileRepository.findAll();
            if (!all.isEmpty()) sp = all.get(0);
        }

        List<Long> districtIds = new ArrayList<>();
        if (sp != null) {
            if (sp.getCoveredDistrictIds() != null && !sp.getCoveredDistrictIds().trim().isEmpty()) {
                for (String sid : sp.getCoveredDistrictIds().split(",")) {
                    try { districtIds.add(Long.parseLong(sid.trim())); } catch (Exception ignored) {}
                }
            }
            if (districtIds.isEmpty() && sp.getPrimaryDistrictId() != null) {
                districtIds.add(sp.getPrimaryDistrictId());
            }
        }
        if (districtIds.isEmpty()) districtIds.add(1L);

        List<Map<String, Object>> list;
        try {
            Long currentSupplierId = (sp != null) ? sp.getId() : -1L;
            String supIdStr = "%" + currentSupplierId + "%";
            list = jdbcTemplate.queryForList(
                "SELECT r.id, r.requisition_code, r.outlet_id, r.product_id, r.product_name, " +
                "COALESCE(p.category, 'Beverages') AS category, " +
                "r.quantity, r.unit_price, r.total_amount, r.urgency, r.status, r.sales_officer_id, r.outlet_remarks, r.created_date, r.updated_date, " +
                "o.outlet_name, o.franchise_name, o.branch_name, o.city, o.area, o.sub_route, o.location_address, o.contact_phone, o.district_id " +
                "FROM outlet_requisitions r " +
                "LEFT JOIN outlets o ON r.outlet_id = o.outlet_id " +
                "LEFT JOIN products p ON r.product_id = p.product_id " +
                "LEFT JOIN psr_orders po ON r.requisition_code = po.order_code " +
                "WHERE (COALESCE(r.supplier_id, po.supplier_id) = ? OR (r.supplier_id IS NULL AND po.supplier_id IS NULL AND r.sales_officer_id IN (" +
                "    SELECT so.id FROM sales_officers so WHERE so.supplier_id = ? OR so.allocated_supplier_ids LIKE ?" +
                "))) " +
                "ORDER BY r.created_date DESC FETCH FIRST 100 ROWS ONLY",
                currentSupplierId, currentSupplierId, supIdStr
            );
        } catch (Exception e) {
            try {
                Long currentSupplierId = (sp != null) ? sp.getId() : -1L;
                list = jdbcTemplate.queryForList(
                    "SELECT r.id, r.requisition_code, r.outlet_id, r.product_id, r.product_name, " +
                    "COALESCE(p.category, 'Beverages') AS category, " +
                    "r.quantity, r.unit_price, r.total_amount, r.urgency, r.status, r.sales_officer_id, r.outlet_remarks, r.created_date, r.updated_date, " +
                    "o.outlet_name, o.franchise_name, o.branch_name, o.city, o.area, o.sub_route, o.location_address, o.contact_phone, o.district_id " +
                    "FROM outlet_requisitions r " +
                    "LEFT JOIN outlets o ON r.outlet_id = o.outlet_id " +
                    "LEFT JOIN products p ON r.product_id = p.product_id " +
                    "LEFT JOIN psr_orders po ON r.requisition_code = po.order_code " +
                    "ORDER BY r.created_date DESC FETCH FIRST 100 ROWS ONLY"
                );
            } catch (Exception ex) {
                return ResponseEntity.ok(Collections.emptyList());
            }
        }

        if (list.isEmpty()) {
            return ResponseEntity.ok(Collections.emptyList());
        }

        List<Map<String, Object>> normalizedRawList = new ArrayList<>();
        for (Map<String, Object> rawRow : list) {
            Map<String, Object> norm = new LinkedHashMap<>();
            for (Map.Entry<String, Object> e : rawRow.entrySet()) {
                norm.put(e.getKey() != null ? e.getKey().toLowerCase() : "", e.getValue());
            }
            normalizedRawList.add(norm);
        }
        list = normalizedRawList;

        List<DistrictInventory> allDistInvs = districtInventoryRepository.findAll();
        Map<String, Integer> distStockMap = new HashMap<>();
        for (DistrictInventory di : allDistInvs) {
            distStockMap.put(di.getDistrictId() + "_" + di.getProductId(), di.getCurrentStock());
        }

        final Long currentSpId = (sp != null) ? sp.getId() : null;
        List<SalesOfficer> allSalesOfficers = salesOfficerRepository.findAll();
        Map<Long, SalesOfficer> soByIdMap = allSalesOfficers.stream()
                .collect(Collectors.toMap(SalesOfficer::getId, s -> s, (a, b) -> a));

        List<SalesOfficer> officers = (currentSpId != null)
                ? allSalesOfficers.stream()
                    .filter(so -> (so.getSupplierId() != null && so.getSupplierId().equals(currentSpId))
                            || (so.getAllocatedSupplierIds() != null && Arrays.asList(so.getAllocatedSupplierIds().split(",")).contains(String.valueOf(currentSpId))))
                    .collect(Collectors.toList())
                : Collections.emptyList();

        Map<Long, Integer> purchasedByProduct = new HashMap<>();
        Map<Long, Integer> soldByProduct = new HashMap<>();
        if (sp != null && !sp.getId().equals(1L)) {
            try {
                jdbcTemplate.query(
                    "SELECT sri.product_id, COALESCE(SUM(CASE WHEN sri.approved_quantity > 0 THEN sri.approved_quantity ELSE sri.requested_quantity END), 0) as qty " +
                    "FROM stock_requisition_items sri JOIN stock_requisitions sr ON sri.requisition_id = sr.id " +
                    "WHERE sr.supplier_id = ? AND sr.status IN ('APPROVED', 'COMPLETED', 'DISPATCHED') GROUP BY sri.product_id",
                    rs -> { purchasedByProduct.put(rs.getLong("product_id"), rs.getInt("qty")); },
                    sp.getId()
                );
                jdbcTemplate.query(
                    "SELECT product_id, COALESCE(SUM(quantity), 0) as qty FROM outlet_requisitions " +
                    "WHERE supplier_id = ? AND status IN ('DISPATCHED', 'FULFILLED', 'DELIVERED', 'COMPLETED') GROUP BY product_id",
                    rs -> { soldByProduct.put(rs.getLong("product_id"), rs.getInt("qty")); },
                    sp.getId()
                );
            } catch (Exception ignored) {}
        }

        List<Map<String, Object>> response = new ArrayList<>();
        for (Map<String, Object> row : list) {
            Map<String, Object> map = new HashMap<>(row);
            Long prodId = row.get("product_id") != null ? ((Number) row.get("product_id")).longValue() : 0L;
            String reqCode = row.get("requisition_code") != null ? row.get("requisition_code").toString() : "";
            boolean isSoPurchase = reqCode.startsWith("SO-REQ-") || row.get("outlet_id") == null;
            map.put("is_so_purchase", isSoPurchase);

            // Calculate supplier's individual available depot stock for this product
            int availableStock = 0;
            if (sp != null && sp.getId().equals(1L)) {
                for (Long distId : districtIds) {
                    availableStock += distStockMap.getOrDefault(distId + "_" + prodId, 0);
                }
            } else if (sp != null) {
                int purchased = purchasedByProduct.getOrDefault(prodId, 0);
                int sold = soldByProduct.getOrDefault(prodId, 0);
                availableStock = Math.max(0, purchased - sold);
            }
            map.put("supplier_available_stock", availableStock);

            // Associate with Superadmin-assigned Sales Officer for this area or requisition
            Long existingSoId = row.get("sales_officer_id") != null ? ((Number) row.get("sales_officer_id")).longValue() : null;
            SalesOfficer matchedSO = null;
            if (existingSoId != null) {
                matchedSO = soByIdMap.get(existingSoId);
            }
            if (matchedSO == null) {
                String oArea = row.get("area") != null ? row.get("area").toString().toLowerCase().trim() : "";
                matchedSO = officers.stream()
                        .filter(so -> !oArea.isEmpty() && (oArea.contains(so.getAssignedArea().toLowerCase().trim()) || so.getAssignedArea().toLowerCase().trim().contains(oArea)))
                        .findFirst()
                        .orElse(officers.isEmpty() ? null : officers.get(0));
            }

            if (isSoPurchase) {
                String soName = (matchedSO != null) ? matchedSO.getName() : "Sales Officer";
                String soArea = (matchedSO != null && matchedSO.getAssignedArea() != null) ? matchedSO.getAssignedArea() : "Territory";
                map.put("outlet_id", null);
                map.put("outlet_name", "SO Purchased Inventory Buffer (" + soName + ")");
                map.put("branch_name", soArea + " Territory Buffer");
                map.put("franchise_name", "Sales Officer Stock Buffer");
                map.put("area", soArea);
                map.put("city", (matchedSO != null && matchedSO.getCity() != null) ? matchedSO.getCity() : "Dhaka");
            } else {
                String subRoute = (row.get("sub_route") != null && !row.get("sub_route").toString().trim().isEmpty())
                        ? row.get("sub_route").toString().trim()
                        : ((row.get("area") != null && !row.get("area").toString().trim().isEmpty()) ? row.get("area").toString().trim() + " Sub-Route" : "Main Territory Route");
                map.put("sub_route", subRoute);
            }

            int soPurchasedStock = 0;
            boolean soHasPurchased = false;

            if (matchedSO != null) {
                map.put("sales_officer_id", matchedSO.getId());
                map.put("sales_officer_name", matchedSO.getName());
                map.put("sales_officer_code", matchedSO.getOfficerCode());
                map.put("sales_officer_area", matchedSO.getAssignedArea());
                map.put("sales_officer_phone", matchedSO.getPhone());

                soPurchasedStock = getSalesOfficerPurchasedStock(matchedSO.getId(), prodId);
                soHasPurchased = soPurchasedStock > 0;
            } else {
                map.put("sales_officer_name", "Area Sales Officer (" + (row.get("area") != null ? row.get("area") : "Assigned Zone") + ")");
            }

            map.put("so_purchased_stock", soPurchasedStock);
            map.put("so_has_purchased", soHasPurchased);

            int reqQty = row.get("quantity") != null ? ((Number) row.get("quantity")).intValue() : 0;

            // The supplier dispatches products directly from supplier depot stock
            if (isSoPurchase) {
                map.put("can_dispatch", availableStock > 0);
            } else {
                map.put("can_dispatch", availableStock >= reqQty);
            }

            response.add(map);
        }

        return ResponseEntity.ok(response);
    }

    /**
     * Supplier fulfills / dispatches stock for an outlet requisition
     */
    @PostMapping("/supplier/outlet-requisitions/{id}/dispatch")
    public ResponseEntity<?> fulfillOutletRequisition(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> body) {

        List<Map<String, Object>> reqRows = jdbcTemplate.queryForList("SELECT * FROM outlet_requisitions WHERE id = ?", id);
        if (reqRows.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Outlet requisition not found."));
        }
        Map<String, Object> rawReqRow = reqRows.get(0);
        Map<String, Object> reqRow = new LinkedHashMap<>();
        for (Map.Entry<String, Object> entry : rawReqRow.entrySet()) {
            reqRow.put(entry.getKey() != null ? entry.getKey().toLowerCase() : "", entry.getValue());
        }
        Long outletId = reqRow.get("outlet_id") != null ? ((Number) reqRow.get("outlet_id")).longValue() : null;
        Long productId = reqRow.get("product_id") != null ? ((Number) reqRow.get("product_id")).longValue() : 0L;
        int requestedQty = reqRow.get("quantity") != null ? ((Number) reqRow.get("quantity")).intValue() : 0;
        String reqCode = reqRow.get("requisition_code") != null ? reqRow.get("requisition_code").toString() : "";
        boolean isSoPurchase = reqCode.startsWith("SO-REQ-") || outletId == null;

        int dispatchQty = requestedQty;
        if (isSoPurchase && body != null && body.containsKey("quantity") && body.get("quantity") != null) {
            try { dispatchQty = Integer.parseInt(body.get("quantity").toString()); } catch (Exception ignored) {}
        } else {
            // Outlet requisition: strictly fulfill exact requested quantity — not more or less
            dispatchQty = requestedQty;
        }
        Long userId = (body != null && body.containsKey("user_id") && body.get("user_id") != null) ? Long.parseLong(body.get("user_id").toString()) : 4L;

        // If supplier adjusted product price for retail outlet requisitions, update Product entity.
        // For SO stock purchases, price is centrally assigned by Superadmin for individual districts and CANNOT be edited.
        if (!isSoPurchase && body != null && body.containsKey("unit_price") && body.get("unit_price") != null) {
            try {
                BigDecimal updatedPrice = new BigDecimal(body.get("unit_price").toString());
                if (updatedPrice.compareTo(BigDecimal.ZERO) > 0) {
                    Product prod = productRepository.findById(productId).orElse(null);
                    if (prod != null) {
                        prod.setOutletPrice(updatedPrice);
                        productRepository.save(prod);
                        // Also update requisition unit price and total amount
                        jdbcTemplate.update("UPDATE outlet_requisitions SET unit_price = ?, total_amount = ?, updated_date = CURRENT_TIMESTAMP WHERE id = ?",
                                updatedPrice, updatedPrice.multiply(BigDecimal.valueOf(dispatchQty)), id);
                    }
                }
            } catch (Exception ignored) {}
        }

        // Resolve Sales Officer
        SalesOfficer targetOfficer = null;
        if (body != null && (body.containsKey("sales_officer_id") || body.containsKey("salesOfficerId"))) {
            Object soObj = body.get("sales_officer_id") != null ? body.get("sales_officer_id") : body.get("salesOfficerId");
            try { targetOfficer = salesOfficerRepository.findById(Long.parseLong(soObj.toString())).orElse(null); } catch (Exception ignored) {}
        }
        if (targetOfficer == null && reqRow.get("sales_officer_id") != null) {
            try { targetOfficer = salesOfficerRepository.findById(((Number) reqRow.get("sales_officer_id")).longValue()).orElse(null); } catch (Exception ignored) {}
        }
        if (targetOfficer == null && outletId != null) {
            Outlet o = outletRepository.findById(outletId).orElse(null);
            String oArea = o != null && o.getArea() != null ? o.getArea().toLowerCase().trim() : "";
            List<SalesOfficer> officers = salesOfficerRepository.findAll();
            targetOfficer = officers.stream()
                    .filter(so -> !oArea.isEmpty() && (oArea.contains(so.getAssignedArea().toLowerCase().trim()) || so.getAssignedArea().toLowerCase().trim().contains(oArea)))
                    .findFirst()
                    .orElse(officers.isEmpty() ? null : officers.get(0));
        }

        Product product = productRepository.findById(productId).orElse(null);
        if (product == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Product not found."));
        }

        SupplierProfile sp = supplierProfileRepository.findByUserId(userId).orElse(null);
        if (sp == null) {
            List<SupplierProfile> all = supplierProfileRepository.findAll();
            if (!all.isEmpty()) sp = all.get(0);
        }

        // Check Supplier Depot Stock ONLY for SO buffer purchase (SO buying directly from supplier depot)
        if (isSoPurchase && sp != null) {
            int availableDepotStock = 0;
            List<Long> districtIds = new ArrayList<>();
            if (sp.getCoveredDistrictIds() != null && !sp.getCoveredDistrictIds().trim().isEmpty()) {
                for (String sid : sp.getCoveredDistrictIds().split(",")) {
                    try { districtIds.add(Long.parseLong(sid.trim())); } catch (Exception ignored) {}
                }
            }
            if (districtIds.isEmpty() && sp.getPrimaryDistrictId() != null) districtIds.add(sp.getPrimaryDistrictId());
            for (Long distId : districtIds) {
                var distInv = districtInventoryRepository.findByDistrictIdAndProductId(distId, productId);
                availableDepotStock += distInv.map(DistrictInventory::getCurrentStock).orElse(0);
            }
            if (availableDepotStock <= 0) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Cannot dispatch: Supplier depot stock is 0 cases (out of stock). Please request stock from Superadmin first."));
            }
            if (dispatchQty > availableDepotStock) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Cannot dispatch beyond stock limit: You attempted to supply " + dispatchQty + " cases, but your depot only holds " + availableDepotStock + " cases. Adjust the quantity to at most " + availableDepotStock + " cases."));
            }
        }

        final int finalDispatchQty = dispatchQty;

        // 1. If SO Stock Purchase (SO directly buying stock from Supplier into SO territory buffer)
        if (isSoPurchase) {
            // Deduct from Supplier depot stock
            if (sp != null && sp.getPrimaryDistrictId() != null) {
                districtInventoryRepository.findByDistrictIdAndProductId(sp.getPrimaryDistrictId(), productId).ifPresent(di -> {
                    di.setCurrentStock(Math.max(0, di.getCurrentStock() - finalDispatchQty));
                    districtInventoryRepository.save(di);
                });
            }

            // Credit to Sales Officer Purchased Inventory Buffer (universal Oracle + MySQL upsert)
            if (targetOfficer != null) {
                int updated = jdbcTemplate.update(
                    "UPDATE sales_officer_inventory SET current_stock = current_stock + ?, total_purchased = total_purchased + ?, last_purchased_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP " +
                    "WHERE sales_officer_id = ? AND product_id = ?",
                    dispatchQty, dispatchQty, targetOfficer.getId(), productId
                );
                if (updated == 0) {
                    jdbcTemplate.update(
                        "INSERT INTO sales_officer_inventory (sales_officer_id, product_id, current_stock, total_purchased, total_distributed, last_purchased_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
                        targetOfficer.getId(), productId, dispatchQty, dispatchQty
                    );
                }
            }

            BigDecimal unitPrice = reqRow.get("unit_price") != null ? new BigDecimal(reqRow.get("unit_price").toString()) : (product.getOutletPrice() != null ? product.getOutletPrice() : BigDecimal.ZERO);
            BigDecimal totalAmt = unitPrice.multiply(BigDecimal.valueOf(dispatchQty));
            Long fulfillerSupplierId = (sp != null) ? sp.getId() : null;
            jdbcTemplate.update(
                "UPDATE outlet_requisitions SET status = 'DISPATCHED', quantity = ?, unit_price = ?, total_amount = ?, supplier_id = COALESCE(supplier_id, ?), updated_date = CURRENT_TIMESTAMP WHERE id = ?",
                dispatchQty, unitPrice, totalAmt, fulfillerSupplierId, id
            );

            // Record transaction ledger for Supplier
            if (sp != null) {
                try {
                    SupplierTransaction soTx = new SupplierTransaction(
                        "TXN-SO-" + System.currentTimeMillis() + "-" + (100 + new Random().nextInt(900)),
                        sp.getId(),
                        null,
                        null,
                        reqCode,
                        "SO_BUFFER_SALE",
                        "CREDIT",
                        totalAmt,
                        "SALES_OFFICER_PURCHASE",
                        String.format("Stock purchase dispatch of %d cases of %s %s to Sales Officer %s @ ৳%.2f/case. Total: ৳%.2f",
                            dispatchQty, product.getBrand(), product.getFlavorVariant(),
                            (targetOfficer != null ? targetOfficer.getName() : "SO"),
                            unitPrice.doubleValue(), totalAmt.doubleValue()),
                        "COMPLETED"
                    );
                    supplierTransactionRepository.saveAndFlush(soTx);
                    BigDecimal cur = sp.getWalletBalance() != null ? sp.getWalletBalance() : BigDecimal.ZERO;
                    sp.setWalletBalance(cur.add(totalAmt));
                    supplierProfileRepository.saveAndFlush(sp);
                } catch (Exception ex) {
                    System.err.println("[InventoryController] Failed to record SO purchase txn: " + ex.getMessage());
                }
            }

            // Notify Sales Officer of approved stock purchase
            if (targetOfficer != null) {
                try {
                    AppNotification soNotif = new AppNotification();
                    soNotif.setRecipientRole("SALES_OFFICER");
                    soNotif.setRecipientUserId(targetOfficer.getUserId() != null ? targetOfficer.getUserId() : (100L + targetOfficer.getId()));
                    soNotif.setTitle("Stock Purchase Confirmed by Supplier");
                    soNotif.setMessage("Supplier approved and dispatched " + dispatchQty + " cases of " 
                            + product.getBrand() + " " + product.getFlavorVariant() + " @ ৳" + String.format(Locale.US, "%.2f", unitPrice.doubleValue()) 
                            + "/case. ৳" + String.format(Locale.US, "%.2f", totalAmt.doubleValue()) + " has been successfully purchased and credited to your territory buffer stock.");
                    soNotif.setType("SALES_OFFICER_PURCHASE_CONFIRMED");
                    soNotif.setReferenceCode(reqCode);
                    soNotif.setReferenceId(targetOfficer.getId());
                    notificationRepository.save(soNotif);
                } catch (Exception ignored) {}
            }

            return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Successfully dispatched " + dispatchQty + " cases of " + product.getBrand() + " " + product.getFlavorVariant() + " to Sales Officer " + (targetOfficer != null ? targetOfficer.getName() : "") + "'s territory buffer stock!",
                "is_so_purchase", true,
                "sales_officer_id", targetOfficer != null ? targetOfficer.getId() : null,
                "product_id", productId,
                "quantity", dispatchQty
            ));
        }

        // 2. Retail Outlet Requisition: Dispatch from SO purchased stock or Supplier depot stock
        int soPurchasedStock = targetOfficer != null ? getSalesOfficerPurchasedStock(targetOfficer.getId(), productId) : 0;
        int availableDepotStock = 0;
        if (sp != null) {
            List<Long> districtIds = new ArrayList<>();
            if (sp.getCoveredDistrictIds() != null && !sp.getCoveredDistrictIds().trim().isEmpty()) {
                for (String sid : sp.getCoveredDistrictIds().split(",")) {
                    try { districtIds.add(Long.parseLong(sid.trim())); } catch (Exception ignored) {}
                }
            }
            if (districtIds.isEmpty() && sp.getPrimaryDistrictId() != null) districtIds.add(sp.getPrimaryDistrictId());
            for (Long distId : districtIds) {
                var distInv = districtInventoryRepository.findByDistrictIdAndProductId(distId, productId);
                availableDepotStock += distInv.map(DistrictInventory::getCurrentStock).orElse(0);
            }
        }

        if (soPurchasedStock < dispatchQty && availableDepotStock < dispatchQty) {
            return ResponseEntity.badRequest().body(ApiResponse.fail(
                "Cannot dispatch: Insufficient stock. Supplier depot holds " + availableDepotStock + " cases, Sales Officer buffer holds " + soPurchasedStock + " cases, but outlet requested " + dispatchQty + " cases."
            ));
        }

        SupplyRequest supplyReq = new SupplyRequest(outletId, productId, dispatchQty, "ADD");
        supplyReq.setUserId(userId);
        supplyReq.setRequisitionId(id);
        supplyReq.setSalesOfficerId(targetOfficer.getId());
        supplyReq.setNotes(body != null && body.containsKey("notes") && body.get("notes") != null ? body.get("notes").toString() : "Fulfilling requisition " + reqCode);

        return supplyStockToOutlet(supplyReq);
    }

    /**
     * Endpoint for Supplier to track:
     * 1. Total wholesale stock sold by Supplier (to Sales Officers & Outlets)
     * 2. Specific quantity from that sold stock that has been dispatched to Outlets
     * 3. Remaining field buffer / in-custody pending final outlet dispatch
     * 4. Product-wise and Sales Officer breakdowns
     */
    @GetMapping("/supplier/sold-vs-dispatched")
    public ResponseEntity<?> getSupplierSoldVsDispatched(
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) Long supplierId) {
        try {
            // 1. Resolve Supplier & District
            SupplierProfile supplier = null;
            if (supplierId != null && supplierId > 0) {
                supplier = supplierProfileRepository.findById(supplierId).orElse(null);
            }
            if (supplier == null && userId != null && userId > 0) {
                supplier = supplierProfileRepository.findByUserId(userId).orElse(null);
            }
            if (supplier == null) {
                supplier = supplierProfileRepository.findAll().stream().findFirst().orElse(null);
            }
            Long districtId = (supplier != null && supplier.getPrimaryDistrictId() != null) ? supplier.getPrimaryDistrictId() : 1L;
            final Long currentSupplierId = (supplier != null) ? supplier.getId() : -1L;

            // 2. Fetch all products
            List<Product> products = productRepository.findAll();

            // 3. Fetch Sales Officers assigned or allocated to THIS supplier
            List<SalesOfficer> officers = (supplier != null)
                ? salesOfficerRepository.findAll().stream()
                    .filter(so -> (so.getSupplierId() != null && so.getSupplierId().equals(currentSupplierId))
                            || (so.getAllocatedSupplierIds() != null && Arrays.asList(so.getAllocatedSupplierIds().split(",")).contains(String.valueOf(currentSupplierId))))
                    .collect(Collectors.toList())
                : Collections.emptyList();

            // 4. Query sold requisitions (fulfilled by THIS supplier to SO / outlets)
            String supIdWildcard = "%" + currentSupplierId + "%";
            List<Map<String, Object>> soldRequisitions = (supplier != null) ? jdbcTemplate.queryForList(
                "SELECT r.id, r.requisition_code, r.product_id, r.product_name, r.quantity, r.unit_price, r.total_amount, " +
                "r.sales_officer_id, r.outlet_id, r.status, r.created_date, r.updated_date, " +
                "o.outlet_name, o.branch_name, o.area, o.sub_route " +
                "FROM outlet_requisitions r " +
                "LEFT JOIN outlets o ON r.outlet_id = o.outlet_id " +
                "WHERE (r.supplier_id = ? OR (r.supplier_id IS NULL AND r.sales_officer_id IN (" +
                "    SELECT so.id FROM sales_officers so WHERE so.supplier_id = ? OR so.allocated_supplier_ids LIKE ?" +
                "))) AND r.status IN ('DISPATCHED', 'FULFILLED', 'DELIVERED', 'COMPLETED') " +
                "ORDER BY r.updated_date DESC, r.created_date DESC",
                currentSupplierId, currentSupplierId, supIdWildcard
            ) : Collections.emptyList();

            // 5. Query all outlet distributions (dispatched from SO to Outlets for THIS supplier)
            List<Map<String, Object>> distributions = (supplier != null) ? jdbcTemplate.queryForList(
                "SELECT d.id, d.sales_officer_id, d.outlet_id, d.product_id, d.quantity, " +
                "d.cost_price, d.sale_price, d.total_cost, d.total_revenue, d.profit_earned, " +
                "d.notes, d.distribution_date, " +
                "o.outlet_name, o.branch_name, o.area, o.sub_route, " +
                "p.brand, p.flavor_variant, p.sku " +
                "FROM sales_officer_distributions d " +
                "LEFT JOIN outlets o ON d.outlet_id = o.outlet_id " +
                "LEFT JOIN products p ON d.product_id = p.product_id " +
                "WHERE (d.notes IS NOT NULL AND (" +
                "    EXISTS (SELECT 1 FROM supplier_delivery_dispatches sdd WHERE d.notes LIKE '%' || sdd.dispatch_code || '%' AND sdd.supplier_id = ?) " +
                "    OR EXISTS (SELECT 1 FROM outlet_requisitions req WHERE d.notes LIKE '%' || req.requisition_code || '%' AND req.supplier_id = ?)" +
                ")) " +
                "ORDER BY d.distribution_date DESC",
                currentSupplierId, currentSupplierId
            ) : Collections.emptyList();

            // 6. Query dispatched PSR orders for THIS supplier
            List<Map<String, Object>> psrDispatchedOrders = (supplier != null) ? jdbcTemplate.queryForList(
                "SELECT id, order_code, psr_id, psr_name, sales_officer_id, outlet_id, outlet_name, sub_route, " +
                "product_id, product_name, quantity, unit_price, total_amount, urgency, status, updated_at " +
                "FROM psr_orders WHERE status = 'DISPATCHED' AND (" +
                "    supplier_id = ? OR (supplier_id IS NULL AND sales_officer_id IN (" +
                "        SELECT so.id FROM sales_officers so WHERE so.supplier_id = ? OR so.allocated_supplier_ids LIKE ?" +
                "    ))" +
                ") " +
                "ORDER BY updated_at DESC",
                currentSupplierId, currentSupplierId, supIdWildcard
            ) : Collections.emptyList();

            // 7. Calculate Aggregates
            int totalSoldUnits = 0;
            BigDecimal totalSoldValue = BigDecimal.ZERO;
            for (Map<String, Object> req : soldRequisitions) {
                int q = req.get("quantity") != null ? ((Number) req.get("quantity")).intValue() : 0;
                totalSoldUnits += q;
                if (req.get("total_amount") != null) {
                    totalSoldValue = totalSoldValue.add(new BigDecimal(req.get("total_amount").toString()));
                }
            }

            int totalDispatchedUnits = 0;
            BigDecimal totalDispatchedValue = BigDecimal.ZERO;
            for (Map<String, Object> d : distributions) {
                int q = d.get("quantity") != null ? ((Number) d.get("quantity")).intValue() : 0;
                totalDispatchedUnits += q;
                if (d.get("total_revenue") != null) {
                    totalDispatchedValue = totalDispatchedValue.add(new BigDecimal(d.get("total_revenue").toString()));
                }
            }

            int pendingOutletDispatchUnits = Math.max(0, totalSoldUnits - totalDispatchedUnits);
            double fulfillmentRate = totalSoldUnits > 0 
                ? Math.min(100.0, ((double) totalDispatchedUnits / totalSoldUnits) * 100.0) 
                : 0.0;

            // 8. Superadmin Purchased Stock Calculation for Supplier
            List<Long> supplierDistrictIds = new ArrayList<>();
            supplierDistrictIds.add(districtId);
            if (supplier != null && supplier.getCoveredDistrictIds() != null && !supplier.getCoveredDistrictIds().trim().isEmpty()) {
                for (String sId : supplier.getCoveredDistrictIds().split(",")) {
                    try {
                        Long dId = Long.parseLong(sId.trim());
                        if (!supplierDistrictIds.contains(dId)) {
                            supplierDistrictIds.add(dId);
                        }
                    } catch (NumberFormatException ignored) {}
                }
            }
            Map<Long, Integer> districtStockMap = new HashMap<>();
            Map<Long, Integer> districtLooseBottlesMap = new HashMap<>();
            for (Long dId : supplierDistrictIds) {
                for (DistrictInventory di : districtInventoryRepository.findByDistrictId(dId)) {
                    districtStockMap.put(di.getProductId(), districtStockMap.getOrDefault(di.getProductId(), 0) + di.getCurrentStock());
                    districtLooseBottlesMap.put(di.getProductId(), districtLooseBottlesMap.getOrDefault(di.getProductId(), 0) + di.getLooseBottles());
                }
            }
            Map<Long, DistrictProductPricing> distPricingMap = districtProductPricingRepository.findByDistrictId(districtId).stream()
                    .collect(Collectors.toMap(DistrictProductPricing::getProductId, dp -> dp, (a, b) -> a));

            Map<Long, Integer> superadminPurchasedMap = new HashMap<>();
            Map<Long, BigDecimal> superadminPurchasedValueMap = new HashMap<>();
            if (supplier != null) {
                try {
                    List<Map<String, Object>> superadminOrders = jdbcTemplate.queryForList(
                        "SELECT sri.product_id, " +
                        "COALESCE(SUM(CASE WHEN sri.approved_quantity > 0 THEN sri.approved_quantity ELSE sri.requested_quantity END), 0) AS total_cases, " +
                        "COALESCE(SUM((CASE WHEN sri.approved_quantity > 0 THEN sri.approved_quantity ELSE sri.requested_quantity END) * COALESCE(dpp.supplier_price, p.supplier_price, p.base_price, 35) * 1.05), 0) AS total_val " +
                        "FROM stock_requisition_items sri " +
                        "JOIN stock_requisitions sr ON sri.requisition_id = sr.id " +
                        "LEFT JOIN products p ON sri.product_id = p.product_id " +
                        "LEFT JOIN district_product_pricing dpp ON dpp.district_id = sr.district_id AND dpp.product_id = sri.product_id " +
                        "WHERE sr.supplier_id = ? AND sr.status IN ('APPROVED', 'COMPLETED', 'DISPATCHED') " +
                        "GROUP BY sri.product_id",
                        supplier.getId()
                    );
                    for (Map<String, Object> row : superadminOrders) {
                        Long pid = ((Number) row.get("product_id")).longValue();
                        int cases = ((Number) row.get("total_cases")).intValue();
                        BigDecimal val = new BigDecimal(row.get("total_val").toString());
                        superadminPurchasedMap.put(pid, cases);
                        superadminPurchasedValueMap.put(pid, val);
                    }
                } catch (Exception ex) {
                    System.err.println("[InventoryController] Failed to query superadmin purchased stock: " + ex.getMessage());
                }
            }

            // Calculate sold quantity per product by this supplier
            Map<Long, Integer> supplierSoldPerProduct = new HashMap<>();
            for (Map<String, Object> req : soldRequisitions) {
                if (req.get("product_id") != null) {
                    Long pid = ((Number) req.get("product_id")).longValue();
                    int q = req.get("quantity") != null ? ((Number) req.get("quantity")).intValue() : 0;
                    supplierSoldPerProduct.put(pid, supplierSoldPerProduct.getOrDefault(pid, 0) + q);
                }
            }

            // Calculate PSR-issued free cases deducted from this supplier's depot stash
            Map<Long, Integer> supplierFreePerProduct = new HashMap<>();
            if (supplier != null) {
                try {
                    List<Map<String, Object>> freeRows = jdbcTemplate.queryForList(
                        "SELECT free_product_id, COALESCE(SUM(free_quantity), 0) AS total_free " +
                        "FROM psr_free_stock_claims WHERE supplier_id = ? AND free_product_id IS NOT NULL AND UPPER(COALESCE(status, 'PENDING_COMPENSATION')) != 'COMPENSATED' GROUP BY free_product_id",
                        supplier.getId()
                    );
                    for (Map<String, Object> fr : freeRows) {
                        Long fpid = ((Number) fr.get("free_product_id")).longValue();
                        int fqty = ((Number) fr.get("total_free")).intValue();
                        supplierFreePerProduct.put(fpid, fqty);
                    }
                } catch (Exception ignored) {}
            }

            // Calculate approved product refunds returned by this supplier to Superadmin
            Map<Long, Integer> supplierRefundedToSuperadminMap = new HashMap<>();
            if (supplier != null) {
                try {
                    List<Map<String, Object>> refRows = jdbcTemplate.queryForList(
                        "SELECT product_id, COALESCE(SUM(refund_quantity), 0) AS total_refunded " +
                        "FROM supplier_product_refunds WHERE supplier_id = ? AND product_id IS NOT NULL AND UPPER(COALESCE(status, '')) = 'APPROVED' GROUP BY product_id",
                        supplier.getId()
                    );
                    for (Map<String, Object> rr : refRows) {
                        Long rpid = ((Number) rr.get("product_id")).longValue();
                        int rqty = ((Number) rr.get("total_refunded")).intValue();
                        supplierRefundedToSuperadminMap.put(rpid, rqty);
                    }
                } catch (Exception ignored) {}
            }

            // Build Superadmin Purchased Inventory breakdown
            List<Map<String, Object>> superadminPurchasedInventory = new ArrayList<>();
            int totalPurchasedFromSuperadminCases = 0;
            BigDecimal totalPurchasedFromSuperadminValue = BigDecimal.ZERO;
            int currentTotalDepotStock = 0;
            Map<String, Integer> categoryPurchasedCases = new LinkedHashMap<>();
            Map<String, Integer> categoryDepotStock = new LinkedHashMap<>();

            for (Product p : products) {
                int purchased = superadminPurchasedMap.getOrDefault(p.getProductId(), 0);
                int soldQty = supplierSoldPerProduct.getOrDefault(p.getProductId(), 0);
                int freeBottles = supplierFreePerProduct.getOrDefault(p.getProductId(), 0);
                int bpc = (p.getBottlesPerCase() != null && p.getBottlesPerCase() > 0) ? p.getBottlesPerCase() : 24;
                int freeQty = freeBottles / bpc;
                int refundedQty = supplierRefundedToSuperadminMap.getOrDefault(p.getProductId(), 0);
                int depotStock;
                if (districtStockMap.containsKey(p.getProductId())) {
                    // Use real-time depot inventory from district_inventory table for this supplier
                    depotStock = Math.max(0, districtStockMap.getOrDefault(p.getProductId(), 0));
                } else {
                    // Fallback if no district_inventory row exists yet
                    depotStock = Math.max(0, purchased - soldQty - freeQty - refundedQty);
                }

                String cat = p.getCategory() != null && !p.getCategory().trim().isEmpty() ? p.getCategory().trim() : "Beverages";

                Map<String, Object> item = new HashMap<>();
                item.put("product_id", p.getProductId());
                item.put("brand", p.getBrand());
                item.put("flavor_variant", p.getFlavorVariant());
                item.put("product_name", p.getBrand() + " " + (p.getFlavorVariant() != null ? p.getFlavorVariant() : ""));
                item.put("category", cat);
                item.put("sku", p.getSku());
                item.put("packaging", p.getPackaging());
                item.put("size_volume", p.getSizeVolume());
                item.put("image_url", p.getImageUrl());
                DistrictProductPricing dpp = distPricingMap.get(p.getProductId());
                BigDecimal unitPrice = (dpp != null && dpp.getSupplierPrice() != null)
                        ? dpp.getSupplierPrice()
                        : (p.getSupplierPrice() != null ? p.getSupplierPrice() : (p.getBasePrice() != null ? p.getBasePrice() : BigDecimal.valueOf(35)));
                item.put("unit_price", unitPrice);
                int looseBottles = districtStockMap.containsKey(p.getProductId())
                        ? districtLooseBottlesMap.getOrDefault(p.getProductId(), 0)
                        : 0;
                int totalBottles = Math.max(0, depotStock * bpc + looseBottles);
                item.put("purchased_stock", purchased);
                item.put("current_depot_stock", depotStock);
                item.put("loose_bottles", looseBottles);
                item.put("total_bottles", totalBottles);
                item.put("bottles_per_case", bpc);
                BigDecimal itemTotal = superadminPurchasedValueMap.containsKey(p.getProductId())
                        ? superadminPurchasedValueMap.get(p.getProductId()).setScale(2, java.math.RoundingMode.HALF_UP)
                        : unitPrice.multiply(BigDecimal.valueOf(purchased)).multiply(BigDecimal.valueOf(1.05)).setScale(2, java.math.RoundingMode.HALF_UP);
                item.put("total_purchase_value", itemTotal);

                superadminPurchasedInventory.add(item);

                totalPurchasedFromSuperadminCases += purchased;
                totalPurchasedFromSuperadminValue = totalPurchasedFromSuperadminValue.add(itemTotal);
                currentTotalDepotStock += depotStock;

                categoryPurchasedCases.put(cat, categoryPurchasedCases.getOrDefault(cat, 0) + purchased);
                categoryDepotStock.put(cat, categoryDepotStock.getOrDefault(cat, 0) + depotStock);
            }

            // 9. Product-wise Sold vs Dispatched
            Map<Long, Map<String, Object>> prodStats = new LinkedHashMap<>();
            for (Product p : products) {
                Map<String, Object> pm = new HashMap<>();
                pm.put("product_id", p.getProductId());
                pm.put("brand", p.getBrand());
                pm.put("flavor_variant", p.getFlavorVariant());
                pm.put("category", p.getCategory() != null && !p.getCategory().trim().isEmpty() ? p.getCategory().trim() : "Beverages");
                pm.put("product_name", p.getBrand() + " " + (p.getFlavorVariant() != null ? p.getFlavorVariant() : ""));
                pm.put("sku", p.getSku());
                pm.put("image_url", p.getImageUrl());
                pm.put("dispatched_quantity", 0);
                pm.put("dispatched_value", BigDecimal.ZERO);
                pm.put("remaining_quantity", 0);

                int superadminPurchased = superadminPurchasedMap.getOrDefault(p.getProductId(), 0);
                int soldQty = supplierSoldPerProduct.getOrDefault(p.getProductId(), 0);
                int freeBottles = supplierFreePerProduct.getOrDefault(p.getProductId(), 0);
                int bpc = (p.getBottlesPerCase() != null && p.getBottlesPerCase() > 0) ? p.getBottlesPerCase() : 24;
                int freeQty = freeBottles / bpc;
                int refundedQty = supplierRefundedToSuperadminMap.getOrDefault(p.getProductId(), 0);
                int depotStock;
                if (districtStockMap.containsKey(p.getProductId())) {
                    depotStock = Math.max(0, districtStockMap.getOrDefault(p.getProductId(), 0));
                } else {
                    depotStock = Math.max(0, superadminPurchased - soldQty - freeQty - refundedQty);
                }
                pm.put("depot_stock", depotStock);
                pm.put("superadmin_purchased_stock", superadminPurchased);

                prodStats.put(p.getProductId(), pm);
            }

            for (Map<String, Object> d : distributions) {
                if (d.get("product_id") != null) {
                    Long pid = ((Number) d.get("product_id")).longValue();
                    Map<String, Object> pm = prodStats.get(pid);
                    if (pm != null) {
                        int q = d.get("quantity") != null ? ((Number) d.get("quantity")).intValue() : 0;
                        int prevQ = (int) pm.get("dispatched_quantity");
                        pm.put("dispatched_quantity", prevQ + q);
                        if (d.get("total_revenue") != null) {
                            BigDecimal prevVal = (BigDecimal) pm.get("dispatched_value");
                            pm.put("dispatched_value", prevVal.add(new BigDecimal(d.get("total_revenue").toString())));
                        }
                    }
                }
            }

            List<Map<String, Object>> productBreakdown = new ArrayList<>();
            for (Map<String, Object> pm : prodStats.values()) {
                int dispatched = (int) pm.get("dispatched_quantity");
                pm.put("remaining_quantity", 0);
                if (dispatched > 0 || ((int) pm.get("depot_stock")) > 0 || ((int) pm.get("superadmin_purchased_stock")) > 0) {
                    productBreakdown.add(pm);
                }
            }

            // 9. Sales Officer Sold vs Dispatched Breakdown
            Map<Long, Map<String, Object>> soStats = new LinkedHashMap<>();
            for (SalesOfficer so : officers) {
                Map<String, Object> som = new HashMap<>();
                som.put("sales_officer_id", so.getId());
                som.put("name", so.getName());
                som.put("code", so.getOfficerCode());
                som.put("assigned_area", so.getAssignedArea());
                som.put("phone", so.getPhone());
                som.put("dispatched_quantity", 0);
                som.put("dispatched_value", BigDecimal.ZERO);
                som.put("remaining_quantity", 0);
                soStats.put(so.getId(), som);
            }

            for (Map<String, Object> d : distributions) {
                if (d.get("sales_officer_id") != null) {
                    Long soId = ((Number) d.get("sales_officer_id")).longValue();
                    Map<String, Object> som = soStats.get(soId);
                    if (som != null) {
                        int q = d.get("quantity") != null ? ((Number) d.get("quantity")).intValue() : 0;
                        som.put("dispatched_quantity", ((int) som.get("dispatched_quantity")) + q);
                        if (d.get("total_revenue") != null) {
                            som.put("dispatched_value", ((BigDecimal) som.get("dispatched_value")).add(new BigDecimal(d.get("total_revenue").toString())));
                        }
                    }
                }
            }

            List<Map<String, Object>> officerBreakdown = new ArrayList<>();
            for (Map<String, Object> som : soStats.values()) {
                som.put("remaining_quantity", 0);
                officerBreakdown.add(som);
            }

            // Summary Map
            int activeCategoriesCount = (int) categoryPurchasedCases.values().stream().filter(c -> c > 0).count();
            if (activeCategoriesCount == 0 && currentTotalDepotStock > 0) {
                activeCategoriesCount = (int) categoryDepotStock.values().stream().filter(c -> c > 0).count();
            }

            Map<String, Object> summary = new HashMap<>();
            summary.put("total_dispatched_units", totalDispatchedUnits);
            summary.put("total_dispatched_value", totalDispatchedValue);
            summary.put("pending_outlet_dispatch_units", pendingOutletDispatchUnits);
            summary.put("total_purchased_from_superadmin_cases", totalPurchasedFromSuperadminCases);
            summary.put("total_purchased_from_superadmin_value", totalPurchasedFromSuperadminValue);
            summary.put("current_total_depot_stock", currentTotalDepotStock);
            summary.put("categories_count", activeCategoriesCount);

            Map<String, Object> response = new HashMap<>();
            if (supplier != null) {
                Map<String, Object> supInfo = new HashMap<>();
                supInfo.put("id", supplier.getId());
                supInfo.put("business_name", supplier.getBusinessName());
                supInfo.put("depot_address", supplier.getDepotAddress());
                supInfo.put("division_name", supplier.getDivisionName());
                supInfo.put("primary_district_id", supplier.getPrimaryDistrictId());
                response.put("supplier_info", supInfo);
            }
            List<Map<String, Object>> allSuppliers = supplierProfileRepository.findAll().stream()
                .map(sp -> {
                    Map<String, Object> sm = new HashMap<>();
                    sm.put("id", sp.getId());
                    sm.put("business_name", sp.getBusinessName());
                    sm.put("division_name", sp.getDivisionName());
                    sm.put("depot_address", sp.getDepotAddress());
                    sm.put("primary_district_id", sp.getPrimaryDistrictId());
                    return sm;
                })
                .collect(Collectors.toList());
            response.put("all_suppliers", allSuppliers);

            response.put("summary", summary);
            response.put("product_breakdown", productBreakdown);
            response.put("superadmin_purchased_inventory", superadminPurchasedInventory);
            response.put("category_breakdown", categoryPurchasedCases.entrySet().stream()
                .filter(e -> e.getValue() > 0 || categoryDepotStock.getOrDefault(e.getKey(), 0) > 0)
                .map(e -> Map.of(
                    "category", e.getKey(),
                    "total_purchased_cases", e.getValue(),
                    "current_depot_stock", categoryDepotStock.getOrDefault(e.getKey(), 0)
                )).toList());
            response.put("officer_breakdown", officerBreakdown);
            response.put("recent_dispatches", distributions);
            response.put("dispatched_psr_orders", psrDispatchedOrders);

            return ResponseEntity.ok(response);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to retrieve sold vs dispatched stats: " + e.getMessage()));
        }
    }
}
