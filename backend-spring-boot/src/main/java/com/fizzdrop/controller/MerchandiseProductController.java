package com.fizzdrop.controller;

import com.fizzdrop.dto.ApiResponse;
import com.fizzdrop.entity.AppNotification;
import com.fizzdrop.entity.MerchandiseProduct;
import com.fizzdrop.entity.SupplierMerchandiseAllocation;
import com.fizzdrop.entity.SupplierMerchandiseInventory;
import com.fizzdrop.entity.SupplierProfile;
import com.fizzdrop.repository.AppNotificationRepository;
import com.fizzdrop.repository.MerchandiseProductRepository;
import com.fizzdrop.repository.SupplierMerchandiseAllocationRepository;
import com.fizzdrop.repository.SupplierMerchandiseInventoryRepository;
import com.fizzdrop.repository.SupplierProfileRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/merchandise")
@CrossOrigin(origins = "*")
public class MerchandiseProductController {

    private final MerchandiseProductRepository merchandiseRepo;
    private final SupplierMerchandiseInventoryRepository supplierMerchRepo;
    private final SupplierMerchandiseAllocationRepository allocationRepo;
    private final SupplierProfileRepository supplierProfileRepo;
    private final AppNotificationRepository notificationRepo;

    @Autowired
    public MerchandiseProductController(
            MerchandiseProductRepository merchandiseRepo,
            SupplierMerchandiseInventoryRepository supplierMerchRepo,
            SupplierMerchandiseAllocationRepository allocationRepo,
            SupplierProfileRepository supplierProfileRepo,
            AppNotificationRepository notificationRepo) {
        this.merchandiseRepo = merchandiseRepo;
        this.supplierMerchRepo = supplierMerchRepo;
        this.allocationRepo = allocationRepo;
        this.supplierProfileRepo = supplierProfileRepo;
        this.notificationRepo = notificationRepo;
    }

    @GetMapping
    public ResponseEntity<List<MerchandiseProduct>> getAllMerchandise(
            @RequestParam(required = false) String brand,
            @RequestParam(required = false) String itemType,
            @RequestParam(required = false) String search) {

        if (search != null && !search.trim().isEmpty()) {
            return ResponseEntity.ok(merchandiseRepo.searchMerchandise(search.trim()));
        }
        if (brand != null && !brand.equalsIgnoreCase("All Brands") && !brand.trim().isEmpty()) {
            return ResponseEntity.ok(merchandiseRepo.findByBrandIgnoreCase(brand.trim()));
        }
        if (itemType != null && !itemType.equalsIgnoreCase("All Items") && !itemType.trim().isEmpty()) {
            return ResponseEntity.ok(merchandiseRepo.findByItemTypeIgnoreCase(itemType.trim()));
        }
        return ResponseEntity.ok(merchandiseRepo.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getMerchandiseById(@PathVariable Long id) {
        Optional<MerchandiseProduct> item = merchandiseRepo.findById(id);
        if (item.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.fail("Merchandise item with ID " + id + " not found"));
        }
        return ResponseEntity.ok(item.get());
    }

    @PostMapping
    public ResponseEntity<?> createMerchandise(@RequestBody MerchandiseProduct product) {
        try {
            if (product.getSku() != null && !product.getSku().trim().isEmpty()) {
                if (merchandiseRepo.findBySku(product.getSku().trim()).isPresent()) {
                    return ResponseEntity.status(HttpStatus.CONFLICT)
                            .body(ApiResponse.fail("SKU '" + product.getSku() + "' already exists in merchandise catalog"));
                }
            }
            MerchandiseProduct saved = merchandiseRepo.save(product);
            return ResponseEntity.status(HttpStatus.CREATED).body(saved);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(ApiResponse.fail("Failed to create merchandise product: " + e.getMessage()));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateMerchandise(@PathVariable Long id, @RequestBody MerchandiseProduct updates) {
        Optional<MerchandiseProduct> opt = merchandiseRepo.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.fail("Merchandise product with ID " + id + " not found"));
        }
        MerchandiseProduct existing = opt.get();
        if (updates.getBrand() != null) existing.setBrand(updates.getBrand());
        if (updates.getItemType() != null) existing.setItemType(updates.getItemType());
        if (updates.getName() != null) existing.setName(updates.getName());
        if (updates.getSku() != null) existing.setSku(updates.getSku());
        if (updates.getSizeSpec() != null) existing.setSizeSpec(updates.getSizeSpec());
        if (updates.getPackaging() != null) existing.setPackaging(updates.getPackaging());
        if (updates.getPrice() != null) existing.setPrice(updates.getPrice());
        if (updates.getStockQuantity() != null) existing.setStockQuantity(updates.getStockQuantity());
        if (updates.getDescription() != null) existing.setDescription(updates.getDescription());
        if (updates.getImageUrl() != null) existing.setImageUrl(updates.getImageUrl());
        if (updates.getWarrantyPeriod() != null) existing.setWarrantyPeriod(updates.getWarrantyPeriod());
        if (updates.getStatus() != null) existing.setStatus(updates.getStatus());

        MerchandiseProduct saved = merchandiseRepo.save(existing);
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteMerchandise(@PathVariable Long id) {
        if (!merchandiseRepo.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.fail("Merchandise product with ID " + id + " not found"));
        }
        merchandiseRepo.deleteById(id);
        return ResponseEntity.ok(ApiResponse.ok("Merchandise product deleted successfully", id));
    }

    /**
     * Superadmin allocates merchandise products directly to a Supplier free of cost (0 deducted from Supplier wallet).
     */
    @PostMapping("/{id}/allocate-to-supplier")
    public ResponseEntity<?> allocateToSupplier(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        try {
            if (body == null || body.get("supplier_id") == null || body.get("quantity") == null) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("supplier_id and quantity are required."));
            }
            Long supplierId = Long.parseLong(body.get("supplier_id").toString());
            int qty = Integer.parseInt(body.get("quantity").toString());
            String notes = body.get("notes") != null ? body.get("notes").toString().trim() : "";

            if (qty <= 0) {
                return ResponseEntity.badRequest().body(ApiResponse.fail("Quantity must be greater than 0."));
            }

            MerchandiseProduct merch = merchandiseRepo.findById(id).orElse(null);
            if (merch == null) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Merchandise item not found."));
            }
            int centralStock = merch.getStockQuantity() != null ? merch.getStockQuantity() : 0;
            if (centralStock < qty) {
                return ResponseEntity.badRequest().body(ApiResponse.fail(
                        "Insufficient central merchandise stock. Available: " + centralStock + ", requested: " + qty));
            }

            SupplierProfile supplier = supplierProfileRepo.findById(supplierId).orElse(null);
            if (supplier == null) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("Supplier not found."));
            }

            // 1. Deduct from Superadmin central merchandise stock
            merch.setStockQuantity(centralStock - qty);
            merch.setUpdatedDate(LocalDateTime.now());
            merchandiseRepo.save(merch);

            // 2. Credit Supplier's merchandise inventory (0 cost deducted from wallet)
            SupplierMerchandiseInventory inv = supplierMerchRepo
                    .findBySupplierIdAndMerchandiseId(supplier.getId(), merch.getMerchandiseId())
                    .orElseGet(SupplierMerchandiseInventory::new);
            inv.setSupplierId(supplier.getId());
            inv.setSupplierName(supplier.getBusinessName());
            inv.setDistrictId(supplier.getPrimaryDistrictId());
            inv.setMerchandiseId(merch.getMerchandiseId());
            inv.setAllocatedQuantity(inv.getAllocatedQuantity() + qty);
            inv.setCurrentStock(inv.getCurrentStock() + qty);
            inv.setUpdatedAt(LocalDateTime.now());
            supplierMerchRepo.save(inv);

            // 3. Record free allocation log (amount_deducted = 0)
            String refCode = "MERCH-FREE-" + (System.currentTimeMillis() % 1000000);
            SupplierMerchandiseAllocation log = new SupplierMerchandiseAllocation();
            log.setSupplierId(supplier.getId());
            log.setSupplierName(supplier.getBusinessName());
            log.setDistrictId(supplier.getPrimaryDistrictId());
            log.setMerchandiseId(merch.getMerchandiseId());
            log.setMerchandiseName(merch.getName());
            log.setSku(merch.getSku());
            log.setQuantity(qty);
            log.setAmountDeducted(BigDecimal.ZERO);
            log.setAllocationType("SUPERADMIN_FREE_GRANT");
            log.setReferenceCode(refCode);
            log.setNotes(notes.isEmpty() ? "Free promotional merchandise allocated by Superadmin (৳0.00 deducted)" : notes);
            log.setCreatedAt(LocalDateTime.now());
            allocationRepo.save(log);

            // 4. Notify Supplier
            try {
                Long notifUid = supplier.getUserId() != null ? supplier.getUserId() : supplier.getId();
                AppNotification notif = new AppNotification();
                notif.setRecipientRole("SUPPLIER");
                notif.setRecipientUserId(notifUid);
                notif.setReferenceId(supplier.getId());
                notif.setTitle("Free Merchandise Received from Superadmin");
                notif.setMessage("Superadmin provided " + qty + " units of " + merch.getName()
                        + " (" + merch.getBrand() + ") to your depot free of cost (৳0.00 deducted).");
                notif.setType("MERCHANDISE_ALLOCATED");
                notif.setReferenceCode(refCode);
                notificationRepo.save(notif);
            } catch (Exception ignored) {}

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Allocated " + qty + " units of " + merch.getName() + " to " + supplier.getBusinessName() + " (Free of cost — ৳0.00 deducted).",
                    "reference_code", refCode,
                    "remaining_central_stock", merch.getStockQuantity(),
                    "supplier_current_stock", inv.getCurrentStock()
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(ApiResponse.fail("Failed to allocate merchandise: " + e.getMessage()));
        }
    }

    /**
     * Supplier Merchandise Inventory & Allocation History.
     */
    @GetMapping("/supplier")
    public ResponseEntity<?> getSupplierMerchandise(
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) Long supplierId) {
        SupplierProfile supplier = null;
        if (supplierId != null && supplierId > 0) {
            supplier = supplierProfileRepo.findById(supplierId).orElse(null);
        }
        if (supplier == null && userId != null && userId > 0) {
            supplier = supplierProfileRepo.findByUserId(userId).orElse(null);
        }
        if (supplier == null) {
            List<SupplierProfile> all = supplierProfileRepo.findAll();
            if (!all.isEmpty()) supplier = all.get(0);
        }
        if (supplier == null) {
            return ResponseEntity.ok(Map.of("inventory", Collections.emptyList(), "allocations", Collections.emptyList()));
        }

        List<SupplierMerchandiseInventory> invRows = supplierMerchRepo.findBySupplierId(supplier.getId());
        Map<Long, MerchandiseProduct> merchMap = new HashMap<>();
        for (MerchandiseProduct mp : merchandiseRepo.findAll()) {
            merchMap.put(mp.getMerchandiseId(), mp);
        }

        List<Map<String, Object>> enrichedInv = new ArrayList<>();
        for (SupplierMerchandiseInventory inv : invRows) {
            MerchandiseProduct mp = merchMap.get(inv.getMerchandiseId());
            Map<String, Object> m = new HashMap<>();
            m.put("id", inv.getId());
            m.put("merchandise_id", inv.getMerchandiseId());
            m.put("supplier_id", inv.getSupplierId());
            m.put("supplier_name", inv.getSupplierName());
            m.put("allocated_quantity", inv.getAllocatedQuantity());
            m.put("current_stock", inv.getCurrentStock());
            m.put("dispatched_quantity", inv.getDispatchedQuantity());
            m.put("updated_at", inv.getUpdatedAt());
            if (mp != null) {
                m.put("brand", mp.getBrand());
                m.put("item_type", mp.getItemType());
                m.put("name", mp.getName());
                m.put("sku", mp.getSku());
                m.put("size_spec", mp.getSizeSpec());
                m.put("packaging", mp.getPackaging());
                m.put("price", mp.getPrice());
                m.put("image_url", mp.getImageUrl());
                m.put("warranty_period", mp.getWarrantyPeriod());
            } else {
                m.put("brand", "Merchandise");
                m.put("item_type", "Promo");
                m.put("name", "Merchandise #" + inv.getMerchandiseId());
                m.put("sku", "MERCH-" + inv.getMerchandiseId());
            }
            enrichedInv.add(m);
        }

        List<SupplierMerchandiseAllocation> allocations = allocationRepo.findBySupplierIdOrderByCreatedAtDesc(supplier.getId());

        Map<String, Object> res = new HashMap<>();
        res.put("supplier_id", supplier.getId());
        res.put("supplier_name", supplier.getBusinessName());
        res.put("district_id", supplier.getPrimaryDistrictId());
        res.put("inventory", enrichedInv);
        res.put("allocations", allocations);
        return ResponseEntity.ok(res);
    }
}
