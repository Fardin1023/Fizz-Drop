package com.fizzdrop.controller;

import com.fizzdrop.dto.ApiResponse;
import com.fizzdrop.entity.CentralInventory;
import com.fizzdrop.entity.CentralStockRestockLog;
import com.fizzdrop.entity.District;
import com.fizzdrop.entity.DistrictInventory;
import com.fizzdrop.entity.DistrictProductPricing;
import com.fizzdrop.entity.Outlet;
import com.fizzdrop.entity.Product;
import com.fizzdrop.entity.SalesOfficer;
import com.fizzdrop.entity.ShopInventory;
import com.fizzdrop.entity.SupplierProfile;
import com.fizzdrop.entity.User;
import com.fizzdrop.repository.CentralInventoryRepository;
import com.fizzdrop.repository.CentralStockRestockLogRepository;
import com.fizzdrop.repository.DistrictInventoryRepository;
import com.fizzdrop.repository.DistrictProductPricingRepository;
import com.fizzdrop.repository.DistrictRepository;
import com.fizzdrop.repository.OutletRepository;
import com.fizzdrop.repository.ProductRepository;
import com.fizzdrop.repository.SalesOfficerRepository;
import com.fizzdrop.repository.ShopInventoryRepository;
import com.fizzdrop.repository.SupplierProfileRepository;
import com.fizzdrop.repository.UserRepository;
import com.fizzdrop.service.RequisitionProcessingService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductRepository productRepository;
    private final ShopInventoryRepository inventoryRepository;
    private final OutletRepository outletRepository;
    private final CentralInventoryRepository centralInventoryRepository;
    private final DistrictInventoryRepository districtInventoryRepository;
    private final SupplierProfileRepository supplierProfileRepository;
    private final DistrictRepository districtRepository;
    private final DistrictProductPricingRepository districtProductPricingRepository;
    private final SalesOfficerRepository salesOfficerRepository;
    private final UserRepository userRepository;
    private final CentralStockRestockLogRepository centralStockRestockLogRepository;

    public ProductController(ProductRepository productRepository, 
                             ShopInventoryRepository inventoryRepository,
                             OutletRepository outletRepository,
                             CentralInventoryRepository centralInventoryRepository,
                             DistrictInventoryRepository districtInventoryRepository,
                             SupplierProfileRepository supplierProfileRepository,
                             DistrictRepository districtRepository,
                             DistrictProductPricingRepository districtProductPricingRepository,
                             SalesOfficerRepository salesOfficerRepository,
                             UserRepository userRepository,
                             CentralStockRestockLogRepository centralStockRestockLogRepository) {
        this.productRepository = productRepository;
        this.inventoryRepository = inventoryRepository;
        this.outletRepository = outletRepository;
        this.centralInventoryRepository = centralInventoryRepository;
        this.districtInventoryRepository = districtInventoryRepository;
        this.supplierProfileRepository = supplierProfileRepository;
        this.districtRepository = districtRepository;
        this.districtProductPricingRepository = districtProductPricingRepository;
        this.salesOfficerRepository = salesOfficerRepository;
        this.userRepository = userRepository;
        this.centralStockRestockLogRepository = centralStockRestockLogRepository;
    }

    private static List<Product> cachedCatalog = null;
    private static long lastCatalogFetch = 0;
    private static final long CATALOG_CACHE_MS = 30000; // 30 seconds

    public static synchronized void invalidateCatalogCache() {
        cachedCatalog = null;
        lastCatalogFetch = 0;
    }

    private void populateProductMetadata(Product p, Long branchId, Long userId, List<Outlet> outlets) {
        batchPopulateProductMetadata(Collections.singletonList(p), branchId, userId, null);
    }

    private void populateProductMetadata(Product p, Long branchId, Long userId, Long supplierId, List<Outlet> outlets) {
        batchPopulateProductMetadata(Collections.singletonList(p), branchId, userId, supplierId);
    }

    private void batchPopulateProductMetadata(List<Product> products, Long branchId, Long userId, Long supplierId) {
        if (products == null || products.isEmpty()) return;

        // Fast-path: When no branch, user or supplier filter is requested (e.g. Superadmin Catalog),
        // we only need central inventory benchmarks. Avoid querying outlets, shop_inventory,
        // supplier_profiles, districts, and district_inventory over the cloud connection!
        if (branchId == null && userId == null && supplierId == null) {
            List<CentralInventory> allCentral = centralInventoryRepository.findAll();
            Map<Long, Integer> centralStockMap = new HashMap<>();
            for (CentralInventory ci : allCentral) {
                centralStockMap.put(ci.getProductId(), ci.getAvailableStock());
            }

            for (Product p : products) {
                int centralStock = centralStockMap.getOrDefault(p.getProductId(), 0);
                p.setCentralStock(centralStock);
                p.setTotalStock(centralStock);
                p.setBranchStock(centralStock);
                p.setSupplierStock(centralStock);
                p.setAvailableOutlets(Collections.emptyList());
                p.setDepotBreakdown(Collections.emptyList());
            }
            return;
        }

        List<Outlet> outlets = outletRepository.findAll();
        List<ShopInventory> allShopInv = inventoryRepository.findAll();
        Map<String, Integer> shopStockMap = new HashMap<>();
        for (ShopInventory si : allShopInv) {
            shopStockMap.put(si.getBranchId() + "_" + si.getProductId(), si.getStockQuantity());
        }

        List<CentralInventory> allCentral = centralInventoryRepository.findAll();
        Map<Long, Integer> centralStockMap = new HashMap<>();
        for (CentralInventory ci : allCentral) {
            centralStockMap.put(ci.getProductId(), ci.getAvailableStock());
        }

        SupplierProfile sp = null;
        if (supplierId != null && supplierId > 0) {
            sp = supplierProfileRepository.findById(supplierId).orElse(null);
        }
        if (sp == null && userId != null && userId > 0) {
            sp = supplierProfileRepository.findByUserId(userId).orElse(null);
        }
        if (sp == null) {
            List<SupplierProfile> allSuppliers = supplierProfileRepository.findAll();
            if (!allSuppliers.isEmpty()) {
                sp = allSuppliers.get(0);
            }
        }

        List<Long> districtIds = new ArrayList<>();
        if (sp != null) {
            if (sp.getPrimaryDistrictId() != null) {
                districtIds.add(sp.getPrimaryDistrictId());
            }
            if (sp.getCoveredDistrictIds() != null && !sp.getCoveredDistrictIds().trim().isEmpty()) {
                for (String sid : sp.getCoveredDistrictIds().split(",")) {
                    try {
                        Long dId = Long.parseLong(sid.trim());
                        if (!districtIds.contains(dId)) {
                            districtIds.add(dId);
                        }
                    } catch (NumberFormatException ignored) {}
                }
            }
        }

        Map<Long, String> districtNameMap = new HashMap<>();
        if (!districtIds.isEmpty()) {
            List<District> dists = districtRepository.findAllById(districtIds);
            for (District d : dists) {
                districtNameMap.put(d.getId(), d.getName());
            }
        }

        List<DistrictInventory> allDistInv = districtInventoryRepository.findAll();
        Map<String, Integer> distStockMap = new HashMap<>();
        for (DistrictInventory di : allDistInv) {
            distStockMap.put(di.getDistrictId() + "_" + di.getProductId(), di.getCurrentStock());
        }

        Map<String, DistrictProductPricing> distPriceMap = new HashMap<>();
        if (!districtIds.isEmpty()) {
            List<DistrictProductPricing> allDpp = districtProductPricingRepository.findAll();
            for (DistrictProductPricing dp : allDpp) {
                if (districtIds.contains(dp.getDistrictId())) {
                    distPriceMap.put(dp.getDistrictId() + "_" + dp.getProductId(), dp);
                }
            }
        }

        for (Product p : products) {
            List<Map<String, Object>> outletList = new ArrayList<>();
            int calculatedTotalStock = 0;

            if (outlets != null && !outlets.isEmpty()) {
                for (Outlet o : outlets) {
                    Integer stock = shopStockMap.get(o.getOutletId() + "_" + p.getProductId());
                    if (stock == null) {
                        stock = 0;
                    }
                    calculatedTotalStock += stock;

                    Map<String, Object> outMap = new HashMap<>();
                    outMap.put("outlet_id", o.getOutletId());
                    outMap.put("outlet_name", o.getOutletName());
                    outMap.put("location_address", o.getLocationAddress());
                    outMap.put("contact_phone", o.getContactPhone());
                    outMap.put("status", o.getStatus());
                    outMap.put("stock_quantity", stock);
                    outMap.put("in_stock", stock > 0);
                    outletList.add(outMap);
                }
            }

            p.setTotalStock(calculatedTotalStock);
            p.setCentralStock(centralStockMap.getOrDefault(p.getProductId(), 0));

            if (branchId != null) {
                p.setBranchStock(shopStockMap.getOrDefault(branchId + "_" + p.getProductId(), 0));
            } else {
                p.setBranchStock(calculatedTotalStock);
            }
            p.setAvailableOutlets(outletList);

            int totalSupplierDepotStock = 0;
            List<Map<String, Object>> depotBreakdown = new ArrayList<>();

            for (Long distId : districtIds) {
                int st = distStockMap.getOrDefault(distId + "_" + p.getProductId(), 0);
                totalSupplierDepotStock += st;

                String distName = districtNameMap.getOrDefault(distId, "District #" + distId);
                Map<String, Object> dm = new HashMap<>();
                dm.put("district_id", distId);
                dm.put("district_name", distName);
                dm.put("stock", st);

                DistrictProductPricing dpp = distPriceMap.get(distId + "_" + p.getProductId());
                if (dpp != null) {
                    dm.put("supplier_price", dpp.getSupplierPrice());
                    dm.put("outlet_price", dpp.getOutletPrice());
                    dm.put("retail_price", dpp.getRetailPrice());
                } else {
                    BigDecimal sup = p.getBasePrice() != null ? p.getBasePrice() : new BigDecimal("25.00");
                    dm.put("supplier_price", sup);
                    dm.put("outlet_price", sup.multiply(new BigDecimal("1.15")).setScale(2, RoundingMode.HALF_UP));
                    dm.put("retail_price", sup.multiply(new BigDecimal("1.30")).setScale(2, RoundingMode.HALF_UP));
                }
                depotBreakdown.add(dm);
            }
            p.setSupplierStock(totalSupplierDepotStock);
            p.setDepotBreakdown(depotBreakdown);
        }
    }

    private Long resolveDistrictId(Long districtId, Long branchId, Long supplierId, Long userId) {
        if (districtId != null && districtId > 0) {
            return districtId;
        }
        if (branchId != null && branchId > 0) {
            Outlet o = outletRepository.findById(branchId).orElse(null);
            if (o != null && o.getDistrictId() != null) {
                return o.getDistrictId();
            }
        }
        if (supplierId != null && supplierId > 0) {
            SupplierProfile sp = supplierProfileRepository.findById(supplierId).orElse(null);
            if (sp != null && sp.getPrimaryDistrictId() != null) {
                return sp.getPrimaryDistrictId();
            }
        }
        if (userId != null && userId > 0) {
            SupplierProfile sp = supplierProfileRepository.findByUserId(userId).orElse(null);
            if (sp != null && sp.getPrimaryDistrictId() != null) {
                return sp.getPrimaryDistrictId();
            }
            SalesOfficer so = salesOfficerRepository.findByUserId(userId).orElse(null);
            if (so != null && so.getDistrictId() != null) {
                return so.getDistrictId();
            }
            User u = userRepository.findById(userId).orElse(null);
            if (u != null && u.getBranchId() != null) {
                Outlet o = outletRepository.findById(u.getBranchId()).orElse(null);
                if (o != null && o.getDistrictId() != null) {
                    return o.getDistrictId();
                }
            }
            // For superadmin (userId = 4) or fallback
            SupplierProfile defaultSp = supplierProfileRepository.findAll().stream().findFirst().orElse(null);
            if (defaultSp != null && defaultSp.getPrimaryDistrictId() != null) {
                return defaultSp.getPrimaryDistrictId();
            }
        }
        return 1L; // Dhaka District HQ Central Logistics default
    }

    private void applyDistrictPricing(List<Product> products, Long districtId) {
        if (products == null || products.isEmpty() || districtId == null) return;
        List<DistrictProductPricing> distPricings = districtProductPricingRepository.findByDistrictId(districtId);
        if (distPricings.isEmpty()) return;

        Map<Long, DistrictProductPricing> pricingMap = distPricings.stream()
                .collect(Collectors.toMap(DistrictProductPricing::getProductId, dp -> dp, (a, b) -> a));

        for (Product p : products) {
            DistrictProductPricing dpp = pricingMap.get(p.getProductId());
            if (dpp != null) {
                if (dpp.getSupplierPrice() != null) {
                    p.setSupplierPrice(dpp.getSupplierPrice());
                    p.setBasePrice(dpp.getSupplierPrice());
                }
                if (dpp.getOutletPrice() != null) {
                    p.setOutletPrice(dpp.getOutletPrice());
                }
                if (dpp.getRetailPrice() != null) {
                    p.setRetailPrice(dpp.getRetailPrice());
                }
            }
        }
    }

    @GetMapping
    public ResponseEntity<List<Product>> getAllProducts(
            @RequestParam(required = false) Long branchId,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) Long supplierId,
            @RequestParam(required = false) Long districtId,
            @RequestParam(required = false) String brand,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search,
            @RequestParam(required = false, defaultValue = "false") boolean includeInactive) {

        Long resolvedDistrictId = resolveDistrictId(districtId, branchId, supplierId, userId);

        boolean isDefaultCatalogQuery = !includeInactive && branchId == null && userId == null && supplierId == null && districtId == null &&
                (brand == null || brand.equalsIgnoreCase("All Brands") || brand.trim().isEmpty()) &&
                (category == null || category.equalsIgnoreCase("All Categories") || category.trim().isEmpty()) &&
                (search == null || search.trim().isEmpty());

        if (isDefaultCatalogQuery) {
            long now = System.currentTimeMillis();
            if (cachedCatalog != null && (now - lastCatalogFetch < CATALOG_CACHE_MS)) {
                return ResponseEntity.ok(cachedCatalog);
            }
        }

        List<Product> products;
        if (search != null && !search.trim().isEmpty()) {
            products = productRepository.searchProducts(search.trim());
        } else if (brand != null && !brand.equalsIgnoreCase("All Brands") && !brand.trim().isEmpty()) {
            products = productRepository.findByBrandIgnoreCase(brand.trim());
        } else if (category != null && !category.equalsIgnoreCase("All Categories") && !category.trim().isEmpty()) {
            products = productRepository.findByCategoryIgnoreCase(category.trim());
        } else {
            products = productRepository.findAll();
        }

        if (!includeInactive) {
            products = products.stream()
                    .filter(p -> !Boolean.FALSE.equals(p.getIsActive()))
                    .collect(Collectors.toList());
        }

        batchPopulateProductMetadata(products, branchId, userId, supplierId);

        // Apply District Pricing allotted by Superadmin
        applyDistrictPricing(products, resolvedDistrictId);

        if (isDefaultCatalogQuery) {
            cachedCatalog = products;
            lastCatalogFetch = System.currentTimeMillis();
        }

        return ResponseEntity.ok(products);
    }

    @GetMapping("/new-arrivals")
    public ResponseEntity<List<Product>> getNewArrivals(
            @RequestParam(required = false) Long branchId,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) Long supplierId) {
        List<Product> list = productRepository.findTopNewArrivals();
        if (list.size() > 8) {
            list = list.subList(0, 8);
        }
        batchPopulateProductMetadata(list, branchId, userId, supplierId);
        Long resolvedDistrictId = resolveDistrictId(null, branchId, supplierId, userId);
        applyDistrictPricing(list, resolvedDistrictId);
        return ResponseEntity.ok(list);
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getProductById(
            @PathVariable Long id,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) Long supplierId) {
        Optional<Product> product = productRepository.findById(id);
        if (product.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.fail("Product with ID " + id + " not found"));
        }
        Product p = product.get();
        List<Outlet> outlets = outletRepository.findAll();
        populateProductMetadata(p, null, userId, supplierId, outlets);
        Long resolvedDistrictId = resolveDistrictId(null, null, supplierId, userId);
        applyDistrictPricing(Collections.singletonList(p), resolvedDistrictId);
        return ResponseEntity.ok(p);
    }

    @PostMapping
    public ResponseEntity<?> createProduct(@RequestBody Product product) {
        try {
            if (product.getCategory() == null || product.getCategory().trim().isEmpty() || "Custom".equalsIgnoreCase(product.getCategory())) {
                if (product.getBrand() != null && !product.getBrand().trim().isEmpty() && !"Custom".equalsIgnoreCase(product.getBrand())) {
                    product.setCategory(product.getBrand().trim());
                } else {
                    product.setCategory("Beverage");
                }
            }
            if (product.getBrand() == null || product.getBrand().trim().isEmpty()) {
                product.setBrand("Beverage");
            }
            if (product.getFlavorVariant() == null || product.getFlavorVariant().trim().isEmpty()) {
                product.setFlavorVariant("Regular");
            }
            if (product.getBasePrice() == null && product.getSupplierPrice() != null) {
                product.setBasePrice(product.getSupplierPrice());
            }
            if (product.getSupplierPrice() == null && product.getBasePrice() != null) {
                product.setSupplierPrice(product.getBasePrice());
            }
            if (product.getOutletPrice() == null && product.getSupplierPrice() != null) {
                product.setOutletPrice(product.getSupplierPrice().multiply(BigDecimal.valueOf(1.15)).setScale(2, java.math.RoundingMode.HALF_UP));
            }
            if (product.getRetailPrice() == null && product.getOutletPrice() != null) {
                product.setRetailPrice(product.getOutletPrice().multiply(BigDecimal.valueOf(1.15)).setScale(2, java.math.RoundingMode.HALF_UP));
            }
            if (product.getBottlesPerCase() == null || product.getBottlesPerCase() <= 0) {
                product.setBottlesPerCase(Product.computeDefaultBottlesPerCase(product.getSizeVolume()));
            }
            Product saved = productRepository.save(product);
            List<Outlet> outlets = outletRepository.findAll();

            // Save custom initial stocks per branch if provided by the supplier
            if (product.getInitialStockByBranch() != null && !product.getInitialStockByBranch().isEmpty()) {
                for (Map.Entry<String, Integer> entry : product.getInitialStockByBranch().entrySet()) {
                    try {
                        Long bId = Long.parseLong(entry.getKey());
                        int qty = entry.getValue() != null ? Math.max(0, entry.getValue()) : 0;
                        inventoryRepository.save(new ShopInventory(bId, saved.getProductId(), qty));
                    } catch (Exception ex) {
                        // ignore malformed keys
                    }
                }
            }

            // Initialize Superadmin central inventory for this product
            int targetFixedStock = (product.getCentralStock() != null && product.getCentralStock() > 0)
                    ? product.getCentralStock()
                    : (product.getTotalStock() != null && product.getTotalStock() > 0)
                    ? product.getTotalStock()
                    : RequisitionProcessingService.getFixedCategoryStock(saved.getCategory());

            centralInventoryRepository.findByProductId(saved.getProductId()).ifPresentOrElse(
                    ci -> {
                        ci.setAvailableStock(targetFixedStock);
                        ci.setCategory(saved.getCategory());
                        centralInventoryRepository.save(ci);
                    },
                    () -> centralInventoryRepository.save(new CentralInventory(
                            saved.getProductId(),
                            saved.getCategory() != null ? saved.getCategory() : "Beverage",
                            targetFixedStock,
                            0
                    ))
            );

            populateProductMetadata(saved, null, null, outlets);
            invalidateCatalogCache();
            return ResponseEntity.status(HttpStatus.CREATED).body(saved);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(ApiResponse.fail("Failed to create product: " + e.getMessage()));
        }
    }

    
    @PutMapping("/{id}/price")
    public ResponseEntity<?> updateProductPrice(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        // District-level pricing is now allotted by Superadmin
        Object distObj = body.get("district_id") != null ? body.get("district_id") : body.get("districtId");
        if (distObj != null) {
            Long distId = Long.parseLong(distObj.toString());
            DistrictProductPricing dpp = districtProductPricingRepository.findByDistrictIdAndProductId(distId, id).orElseGet(() -> {
                DistrictProductPricing np = new DistrictProductPricing();
                np.setDistrictId(distId);
                np.setProductId(id);
                return np;
            });
            if (body.containsKey("supplier_price") && body.get("supplier_price") != null) {
                dpp.setSupplierPrice(new BigDecimal(body.get("supplier_price").toString()));
            }
            if (body.containsKey("outlet_price") && body.get("outlet_price") != null) {
                dpp.setOutletPrice(new BigDecimal(body.get("outlet_price").toString()));
            }
            if (body.containsKey("retail_price") && body.get("retail_price") != null) {
                dpp.setRetailPrice(new BigDecimal(body.get("retail_price").toString()));
            }
            dpp.setUpdatedAt(LocalDateTime.now());
            districtProductPricingRepository.save(dpp);
            invalidateCatalogCache();
            return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "District product pricing allotted successfully by Superadmin!",
                "pricing", dpp
            ));
        }

        return productRepository.findById(id).map(product -> {
            if (body.containsKey("outlet_price") && body.get("outlet_price") != null) {
                product.setOutletPrice(new BigDecimal(body.get("outlet_price").toString()));
            }
            if (body.containsKey("supplier_price") && body.get("supplier_price") != null) {
                product.setSupplierPrice(new BigDecimal(body.get("supplier_price").toString()));
            }
            if (body.containsKey("base_price") && body.get("base_price") != null) {
                product.setBasePrice(new BigDecimal(body.get("base_price").toString()));
            }
            Product saved = productRepository.save(product);
            invalidateCatalogCache();
            return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Product base pricing updated.",
                "product", saved
            ));
        }).orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("success", false, "message", "Product not found")));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateProduct(@PathVariable Long id, @RequestBody Product productUpdates) {
        return productRepository.findById(id).map(existing -> {
            if (productUpdates.getBrand() != null && !productUpdates.getBrand().trim().isEmpty()) {
                existing.setBrand(productUpdates.getBrand().trim());
                if (existing.getCategory() == null || "Custom".equalsIgnoreCase(existing.getCategory())) {
                    existing.setCategory(productUpdates.getBrand().trim());
                }
            }
            if (productUpdates.getFlavorVariant() != null && !productUpdates.getFlavorVariant().trim().isEmpty()) {
                existing.setFlavorVariant(productUpdates.getFlavorVariant().trim());
            }
            if (productUpdates.getPackaging() != null) existing.setPackaging(productUpdates.getPackaging());
            if (productUpdates.getSizeVolume() != null && !productUpdates.getSizeVolume().trim().isEmpty()) {
                existing.setSizeVolume(productUpdates.getSizeVolume().trim());
            }
            if (productUpdates.getBottlesPerCase() != null && productUpdates.getBottlesPerCase() > 0) {
                existing.setBottlesPerCase(productUpdates.getBottlesPerCase());
            } else if (productUpdates.getSizeVolume() != null && !productUpdates.getSizeVolume().trim().isEmpty()) {
                existing.setBottlesPerCase(Product.computeDefaultBottlesPerCase(existing.getSizeVolume()));
            }
            if (productUpdates.getSku() != null) existing.setSku(productUpdates.getSku());
            if (productUpdates.getBasePrice() != null) existing.setBasePrice(productUpdates.getBasePrice());
            if (productUpdates.getSupplierPrice() != null) existing.setSupplierPrice(productUpdates.getSupplierPrice());
            if (productUpdates.getOutletPrice() != null) existing.setOutletPrice(productUpdates.getOutletPrice());
            if (productUpdates.getRetailPrice() != null) existing.setRetailPrice(productUpdates.getRetailPrice());
            if (productUpdates.getCategory() != null) existing.setCategory(productUpdates.getCategory());
            if (productUpdates.getImageUrl() != null) existing.setImageUrl(productUpdates.getImageUrl());
            if (productUpdates.getExpiryDate() != null) existing.setExpiryDate(productUpdates.getExpiryDate());
            
            Product updated = productRepository.save(existing);

            if (productUpdates.getCategory() != null) {
                centralInventoryRepository.findByProductId(existing.getProductId()).ifPresent(ci -> {
                    ci.setCategory(existing.getCategory());
                    centralInventoryRepository.save(ci);
                });
            }

            if (productUpdates.getCentralStock() != null) {
                centralInventoryRepository.findByProductId(existing.getProductId()).ifPresentOrElse(
                    ci -> {
                        ci.setAvailableStock(productUpdates.getCentralStock());
                        ci.setUpdatedAt(java.time.LocalDateTime.now());
                        centralInventoryRepository.save(ci);
                    },
                    () -> {
                        centralInventoryRepository.save(new CentralInventory(
                            existing.getProductId(),
                            existing.getCategory() != null ? existing.getCategory() : "Beverage",
                            productUpdates.getCentralStock(),
                            0
                        ));
                    }
                );
            }

            invalidateCatalogCache();
            return ResponseEntity.ok(updated);
        }).orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(null));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteProduct(@PathVariable Long id) {
        if (!productRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.fail("Product with ID " + id + " not found"));
        }
        centralInventoryRepository.findByProductId(id).ifPresent(centralInventoryRepository::delete);
        try {
            inventoryRepository.deleteAll(inventoryRepository.findAll().stream().filter(i -> id.equals(i.getProductId())).toList());
        } catch (Exception ignored) {}
        productRepository.deleteById(id);
        invalidateCatalogCache();
        return ResponseEntity.ok(ApiResponse.ok("Product deleted successfully", id));
    }

    @RequestMapping(value = "/{id}/toggle-status", method = {RequestMethod.PATCH, RequestMethod.PUT})
    public ResponseEntity<?> toggleProductStatus(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> body) {
        return productRepository.findById(id).map(existing -> {
            boolean nextActive;
            if (body != null && body.containsKey("is_active") && body.get("is_active") != null) {
                nextActive = Boolean.parseBoolean(body.get("is_active").toString());
            } else {
                nextActive = !Boolean.TRUE.equals(existing.getIsActive());
            }
            existing.setIsActive(nextActive);
            existing.setUpdatedDate(java.time.LocalDateTime.now());
            Product saved = productRepository.save(existing);
            invalidateCatalogCache();
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "product_id", saved.getProductId(),
                    "is_active", Boolean.TRUE.equals(saved.getIsActive()),
                    "message", (saved.getBrand() + " " + saved.getFlavorVariant()).trim() +
                            (nextActive ? " activated successfully." : " deactivated successfully.")
            ));
        }).orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("success", false, "error", "Product with ID " + id + " not found")));
    }

    @PostMapping("/{id}/add-stock")
    public ResponseEntity<?> addCentralStock(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        Product product = productRepository.findById(id).orElse(null);
        if (product == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("success", false, "error", "Product with ID " + id + " not found"));
        }

        int addedQuantity = 0;
        Object qtyObj = body != null ? body.getOrDefault("quantity", body.get("added_quantity")) : null;
        if (qtyObj != null) {
            try {
                addedQuantity = Integer.parseInt(qtyObj.toString().trim());
            } catch (NumberFormatException ignored) {
                addedQuantity = 0;
            }
        }
        if (addedQuantity <= 0) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "error", "Quantity to add must be a positive integer."));
        }

        String notes = body != null && body.get("notes") != null ? body.get("notes").toString().trim() : null;
        if (notes != null && notes.isEmpty()) {
            notes = null;
        }

        CentralInventory ci = centralInventoryRepository.findByProductId(id).orElseGet(() -> {
            CentralInventory fresh = new CentralInventory();
            fresh.setProductId(id);
            fresh.setCategory(product.getBrand() != null ? product.getBrand() : "Beverage");
            fresh.setAvailableStock(0);
            fresh.setReservedStock(0);
            return fresh;
        });

        int previousStock = ci.getAvailableStock() != null ? ci.getAvailableStock() : 0;
        int updatedStock = previousStock + addedQuantity;
        ci.setAvailableStock(updatedStock);
        ci.setUpdatedAt(java.time.LocalDateTime.now());
        centralInventoryRepository.save(ci);

        String productName = ((product.getBrand() != null ? product.getBrand() : "") + " "
                + (product.getFlavorVariant() != null ? product.getFlavorVariant() : "")).trim();
        CentralStockRestockLog log = new CentralStockRestockLog();
        log.setProductId(id);
        log.setProductName(productName.isEmpty() ? "Product #" + id : productName);
        log.setSku(product.getSku() != null ? product.getSku() : ("SKU-" + id));
        log.setPreviousStock(previousStock);
        log.setAddedQuantity(addedQuantity);
        log.setUpdatedStock(updatedStock);
        log.setNotes(notes);
        CentralStockRestockLog savedLog = centralStockRestockLogRepository.save(log);

        invalidateCatalogCache();

        return ResponseEntity.ok(Map.of(
                "success", true,
                "product_id", id,
                "product_name", savedLog.getProductName(),
                "previous_stock", previousStock,
                "added_quantity", addedQuantity,
                "updated_stock", updatedStock,
                "log", mapRestockLog(savedLog),
                "message", String.format("Added %d cases to %s (%d -> %d cases).",
                        addedQuantity, savedLog.getProductName(), previousStock, updatedStock)
        ));
    }

    @GetMapping("/stock-history")
    public ResponseEntity<?> getCentralStockHistory(@RequestParam(required = false) Long productId) {
        List<CentralStockRestockLog> logs = productId != null
                ? centralStockRestockLogRepository.findByProductIdOrderByCreatedAtDesc(productId)
                : centralStockRestockLogRepository.findAllByOrderByCreatedAtDesc();
        List<Map<String, Object>> payload = logs.stream()
                .map(this::mapRestockLog)
                .collect(Collectors.toList());
        return ResponseEntity.ok(Map.of(
                "success", true,
                "history", payload
        ));
    }

    private Map<String, Object> mapRestockLog(CentralStockRestockLog log) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", log.getId());
        m.put("product_id", log.getProductId());
        m.put("product_name", log.getProductName());
        m.put("sku", log.getSku());
        m.put("previous_stock", log.getPreviousStock());
        m.put("added_quantity", log.getAddedQuantity());
        m.put("updated_stock", log.getUpdatedStock());
        m.put("notes", log.getNotes() != null ? log.getNotes() : "");
        m.put("created_at", log.getCreatedAt() != null ? log.getCreatedAt().toString() : null);
        return m;
    }
}
