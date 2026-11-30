package com.fizzdrop.controller;

import com.fizzdrop.config.DatabaseConfig;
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
@RequestMapping("/api/v1/free-stocks")
@CrossOrigin(origins = "*")
public class FreeStockController {

    private final FreeStockRepository freeStockRepository;
    private final FreeStockTransactionRepository transactionRepository;
    private final TradeOfferRepository tradeOfferRepository;
    private final DistrictRepository districtRepository;
    private final ProductRepository productRepository;
    private final DistrictProductPricingRepository pricingRepository;
    private final OutletRepository outletRepository;
    private final SalesOfficerRepository salesOfficerRepository;
    private final PreSalesOfficerRepository psrRepository;
    private final SupplierProfileRepository supplierProfileRepository;
    private final JdbcTemplate jdbcTemplate;

    public FreeStockController(FreeStockRepository freeStockRepository,
                               FreeStockTransactionRepository transactionRepository,
                               TradeOfferRepository tradeOfferRepository,
                               DistrictRepository districtRepository,
                               ProductRepository productRepository,
                               DistrictProductPricingRepository pricingRepository,
                               OutletRepository outletRepository,
                               SalesOfficerRepository salesOfficerRepository,
                               PreSalesOfficerRepository psrRepository,
                               SupplierProfileRepository supplierProfileRepository,
                               JdbcTemplate jdbcTemplate) {
        this.freeStockRepository = freeStockRepository;
        this.transactionRepository = transactionRepository;
        this.tradeOfferRepository = tradeOfferRepository;
        this.districtRepository = districtRepository;
        this.productRepository = productRepository;
        this.pricingRepository = pricingRepository;
        this.outletRepository = outletRepository;
        this.salesOfficerRepository = salesOfficerRepository;
        this.psrRepository = psrRepository;
        this.supplierProfileRepository = supplierProfileRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @PostConstruct
    public void initFreeStockTablesAndSync() {
        boolean isOracle = DatabaseConfig.activeDbEngine != null && DatabaseConfig.activeDbEngine.toLowerCase().contains("oracle");
        if (!isOracle) {
            try {
                jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS free_stocks (" +
                    "id BIGINT AUTO_INCREMENT PRIMARY KEY, " +
                    "offer_id BIGINT NULL, " +
                    "offer_title VARCHAR(200) NULL, " +
                    "district_id BIGINT NOT NULL, " +
                    "district_name VARCHAR(100) NULL, " +
                    "division_name VARCHAR(100) NULL, " +
                    "product_id BIGINT NOT NULL, " +
                    "product_name VARCHAR(200) NULL, " +
                    "sku VARCHAR(100) NULL, " +
                    "category VARCHAR(100) NULL, " +
                    "offered_cases INT NOT NULL DEFAULT 100, " +
                    "supplied_cases INT NOT NULL DEFAULT 0, " +
                    "remaining_cases INT NOT NULL DEFAULT 100, " +
                    "unit_value DECIMAL(12,2) NOT NULL DEFAULT 15.00, " +
                    "total_offered_value DECIMAL(15,2) NOT NULL DEFAULT 0.00, " +
                    "total_supplied_value DECIMAL(15,2) NOT NULL DEFAULT 0.00, " +
                    "remaining_value DECIMAL(15,2) NOT NULL DEFAULT 0.00, " +
                    "status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE', " +
                    "notes TEXT NULL, " +
                    "created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
                    "updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
                    "INDEX idx_free_stocks_district (district_id), " +
                    "INDEX idx_free_stocks_product (product_id)" +
                    ")"
                );

                jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS free_stock_transactions (" +
                    "id BIGINT AUTO_INCREMENT PRIMARY KEY, " +
                    "free_stock_id BIGINT NULL, " +
                    "offer_id BIGINT NULL, " +
                    "offer_title VARCHAR(200) NULL, " +
                    "requisition_code VARCHAR(100) NULL, " +
                    "district_id BIGINT NULL, " +
                    "district_name VARCHAR(100) NULL, " +
                    "outlet_id BIGINT NOT NULL, " +
                    "outlet_name VARCHAR(150) NULL, " +
                    "supplier_id BIGINT NULL, " +
                    "supplier_name VARCHAR(150) NULL, " +
                    "product_id BIGINT NOT NULL, " +
                    "product_name VARCHAR(200) NULL, " +
                    "cases_supplied INT NOT NULL DEFAULT 1, " +
                    "unit_value DECIMAL(12,2) NOT NULL DEFAULT 0.00, " +
                    "total_value DECIMAL(15,2) NOT NULL DEFAULT 0.00, " +
                    "status VARCHAR(30) NULL DEFAULT 'DISPATCHED', " +
                    "transaction_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
                    "INDEX idx_fst_requisition (requisition_code), " +
                    "INDEX idx_fst_outlet (outlet_id)" +
                    ")"
                );
            } catch (Exception e) {
                System.err.println("[FreeStockController] DB table init note: " + e.getMessage());
            }
        }

        // Ensure multi-echelon trace columns exist on free_stock_transactions table
        try { jdbcTemplate.execute("ALTER TABLE free_stock_transactions ADD COLUMN sales_officer_id BIGINT NULL"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("ALTER TABLE free_stock_transactions ADD COLUMN sales_officer_name VARCHAR(150) NULL"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("ALTER TABLE free_stock_transactions ADD COLUMN psr_id BIGINT NULL"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("ALTER TABLE free_stock_transactions ADD COLUMN psr_name VARCHAR(150) NULL"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("ALTER TABLE free_stock_transactions ADD COLUMN sub_route VARCHAR(200) NULL"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("ALTER TABLE free_stock_transactions ADD COLUMN remaining_cases INT NULL"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("ALTER TABLE free_stock_transactions ADD COLUMN echelon_stage VARCHAR(50) NULL"); } catch (Exception ignored) {}

        // Zero automatic trade offer seeding: trade schemes are created manually by Superadmin.

        // Sync existing trade offers into free_stocks table
        try {
            List<TradeOffer> offers = tradeOfferRepository.findAll();
            for (TradeOffer offer : offers) {
                Optional<FreeStock> existing = freeStockRepository.findByOfferId(offer.getId());
                if (existing.isEmpty()) {
                    Product freeProd = productRepository.findById(offer.getFreeProductId()).orElse(null);
                    BigDecimal unitVal = BigDecimal.valueOf(15.00);
                    if (freeProd != null) {
                        Optional<DistrictProductPricing> dpp = pricingRepository.findByDistrictIdAndProductId(offer.getDistrictId(), freeProd.getProductId());
                        unitVal = dpp.map(DistrictProductPricing::getOutletPrice)
                                .orElse(freeProd.getOutletPrice() != null ? freeProd.getOutletPrice() : BigDecimal.valueOf(15.00));
                    }

                    FreeStock fs = new FreeStock();
                    fs.setOfferId(offer.getId());
                    fs.setOfferTitle(offer.getTitle());
                    fs.setDistrictId(offer.getDistrictId());
                    fs.setDistrictName(offer.getDistrictName());
                    fs.setDivisionName(offer.getDivisionName());
                    fs.setProductId(offer.getFreeProductId());
                    fs.setProductName(offer.getFreeProductName());
                    fs.setCategory(freeProd != null ? freeProd.getCategory() : "Beverage");
                    fs.setSku(freeProd != null ? freeProd.getSku() : "FREE-STOCK-SKU");
                    fs.setOfferedCases(100); // 100 cases standard promotional allocation
                    fs.setSuppliedCases(0);
                    fs.setUnitValue(unitVal);
                    fs.setStatus(offer.getStatus());
                    fs.setNotes("Allocated for trade scheme: " + offer.getTitle());
                    freeStockRepository.save(fs);
                }
            }

            // Also sync past outlet free stock orders (like REQ-FREE-) into transactions
            List<Map<String, Object>> pastFreeReqs = jdbcTemplate.queryForList(
                    "SELECT id, requisition_code, outlet_id, product_id, product_name, quantity, unit_price, total_amount, status, outlet_remarks, admin_supplier_notes, supplier_id, created_date " +
                    "FROM outlet_requisitions WHERE requisition_code LIKE 'REQ-FREE-%' OR outlet_remarks LIKE '%FREE BONUS STOCK%'"
            );

            for (Map<String, Object> r : pastFreeReqs) {
                String reqCode = r.get("requisition_code") != null ? r.get("requisition_code").toString() : "";
                List<FreeStockTransaction> existTx = transactionRepository.findByRequisitionCode(reqCode);
                if (existTx.isEmpty() && !reqCode.isEmpty()) {
                    Long outletId = r.get("outlet_id") != null ? ((Number) r.get("outlet_id")).longValue() : 1L;
                    Long prodId = r.get("product_id") != null ? ((Number) r.get("product_id")).longValue() : 1L;
                    int qty = r.get("quantity") != null ? ((Number) r.get("quantity")).intValue() : 1;
                    Long supId = r.get("supplier_id") != null ? ((Number) r.get("supplier_id")).longValue() : 1L;

                    Outlet outlet = outletRepository.findById(outletId).orElse(null);
                    Product prod = productRepository.findById(prodId).orElse(null);

                    BigDecimal unitVal = BigDecimal.valueOf(15.00);
                    if (outlet != null && prod != null) {
                        Long distId = outlet.getDistrictId() != null ? outlet.getDistrictId() : 1L;
                        Optional<DistrictProductPricing> dpp = pricingRepository.findByDistrictIdAndProductId(distId, prod.getProductId());
                        unitVal = dpp.map(DistrictProductPricing::getOutletPrice)
                                .orElse(prod.getOutletPrice() != null ? prod.getOutletPrice() : BigDecimal.valueOf(15.00));
                    }

                    // Find corresponding FreeStock record
                    FreeStock fs = null;
                    if (outlet != null && outlet.getDistrictId() != null) {
                        fs = freeStockRepository.findByDistrictIdAndProductId(outlet.getDistrictId(), prodId).orElse(null);
                    }
                    if (fs == null) {
                        List<FreeStock> byProd = freeStockRepository.findByProductId(prodId);
                        if (!byProd.isEmpty()) fs = byProd.get(0);
                    }

                    FreeStockTransaction tx = new FreeStockTransaction();
                    if (fs != null) {
                        tx.setFreeStockId(fs.getId());
                        tx.setOfferId(fs.getOfferId());
                        tx.setOfferTitle(fs.getOfferTitle());
                    }
                    tx.setRequisitionCode(reqCode);
                    tx.setDistrictId(outlet != null ? outlet.getDistrictId() : 1L);
                    tx.setDistrictName(outlet != null && outlet.getDistrictName() != null ? outlet.getDistrictName() : "Dhaka");
                    tx.setOutletId(outletId);
                    tx.setOutletName(outlet != null ? outlet.getOutletName() : "Retail Outlet");
                    tx.setSupplierId(supId);
                    tx.setSupplierName("Regional Beverage Depot");
                    tx.setProductId(prodId);
                    tx.setProductName(prod != null ? (prod.getBrand() + " " + prod.getFlavorVariant()) : (r.get("product_name") != null ? r.get("product_name").toString() : "Aquafina"));
                    tx.setCasesSupplied(qty);
                    tx.setUnitValue(unitVal);
                    tx.setTotalValue(unitVal.multiply(BigDecimal.valueOf(qty)));
                    tx.setStatus("DISPATCHED");
                    transactionRepository.save(tx);

                    // Update parent FreeStock supplied count
                    if (fs != null) {
                        fs.setSuppliedCases(fs.getSuppliedCases() + qty);
                        freeStockRepository.save(fs);
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("[FreeStockController] DB sync error: " + e.getMessage());
        }
    }

    /**
     * Dedicated endpoint for Superadmin: List of products offered free on Trade Offers
     * with their associated trade schemes, remaining free stock, and supplied counts.
     */
    @GetMapping("/trade-offer-products")
    public ResponseEntity<?> getTradeOfferFreeProducts() {
        List<FreeStock> freeStocks = freeStockRepository.findAll();
        List<TradeOffer> offers = tradeOfferRepository.findAll();

        // Group free stocks by product ID
        Map<Long, Map<String, Object>> productMap = new LinkedHashMap<>();

        for (FreeStock fs : freeStocks) {
            Long prodId = fs.getProductId();
            if (prodId == null) continue;

            productMap.putIfAbsent(prodId, new HashMap<>());
            Map<String, Object> pData = productMap.get(prodId);

            if (!pData.containsKey("product_id")) {
                Product p = productRepository.findById(prodId).orElse(null);
                pData.put("product_id", prodId);
                pData.put("product_name", fs.getProductName() != null ? fs.getProductName() : (p != null ? p.getBrand() + " " + p.getFlavorVariant() : "Free Product #" + prodId));
                pData.put("brand", p != null ? p.getBrand() : "FizzDrop Brand");
                pData.put("flavor_variant", p != null ? p.getFlavorVariant() : "");
                pData.put("size_volume", p != null ? p.getSizeVolume() : "");
                pData.put("sku", fs.getSku() != null ? fs.getSku() : (p != null ? p.getSku() : "FREE-" + prodId));
                pData.put("category", fs.getCategory() != null ? fs.getCategory() : (p != null ? p.getCategory() : "Beverage"));
                pData.put("unit_value", fs.getUnitValue() != null ? fs.getUnitValue() : BigDecimal.valueOf(15.00));
                pData.put("offered_cases", 0);
                pData.put("supplied_cases", 0);
                pData.put("remaining_cases", 0);
                pData.put("remaining_value", BigDecimal.ZERO);
                pData.put("offers", new ArrayList<Map<String, Object>>());
                pData.put("allocations", new ArrayList<Map<String, Object>>());
            }

            int off = fs.getOfferedCases() != null ? fs.getOfferedCases() : 0;
            int sup = fs.getSuppliedCases() != null ? fs.getSuppliedCases() : 0;
            int rem = fs.getRemainingCases() != null ? fs.getRemainingCases() : 0;
            BigDecimal val = fs.getRemainingValue() != null ? fs.getRemainingValue() : BigDecimal.ZERO;

            pData.put("offered_cases", (int) pData.get("offered_cases") + off);
            pData.put("supplied_cases", (int) pData.get("supplied_cases") + sup);
            pData.put("remaining_cases", (int) pData.get("remaining_cases") + rem);
            pData.put("remaining_value", ((BigDecimal) pData.get("remaining_value")).add(val));

            @SuppressWarnings("unchecked")
            List<Map<String, Object>> allocations = (List<Map<String, Object>>) pData.get("allocations");
            allocations.add(Map.of(
                "id", fs.getId(),
                "district_id", fs.getDistrictId() != null ? fs.getDistrictId() : 0L,
                "district_name", fs.getDistrictName() != null ? fs.getDistrictName() : "General",
                "offered_cases", off,
                "supplied_cases", sup,
                "remaining_cases", rem,
                "status", fs.getStatus() != null ? fs.getStatus() : "ACTIVE"
            ));
        }

        // Attach linked trade offers
        for (TradeOffer to : offers) {
            Long freeProdId = to.getFreeProductId();
            if (freeProdId != null && productMap.containsKey(freeProdId)) {
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> pOffers = (List<Map<String, Object>>) productMap.get(freeProdId).get("offers");
                pOffers.add(Map.of(
                    "offer_id", to.getId(),
                    "title", to.getTitle(),
                    "buy_product_name", to.getBuyProductName() != null ? to.getBuyProductName() : "",
                    "buy_quantity_cases", to.getBuyQuantityCases() != null ? to.getBuyQuantityCases() : 10,
                    "free_quantity_cases", to.getFreeQuantityCases() != null ? to.getFreeQuantityCases() : 1,
                    "district_name", to.getDistrictName() != null ? to.getDistrictName() : "All",
                    "status", to.getStatus() != null ? to.getStatus() : "ACTIVE"
                ));
            }
        }

        return ResponseEntity.ok(new ArrayList<>(productMap.values()));
    }

    /**
     * Get all free stocks allocations
     */
    @GetMapping
    public ResponseEntity<?> getAllFreeStocks(@RequestParam(value = "district_id", required = false) Long districtId,
                                              @RequestParam(value = "product_id", required = false) Long productId,
                                              @RequestParam(value = "status", required = false) String status) {
        List<FreeStock> list = freeStockRepository.findAllByOrderByCreatedAtDesc();

        if (districtId != null) {
            list = list.stream().filter(f -> Objects.equals(f.getDistrictId(), districtId)).collect(Collectors.toList());
        }
        if (productId != null) {
            list = list.stream().filter(f -> Objects.equals(f.getProductId(), productId)).collect(Collectors.toList());
        }
        if (status != null && !status.equalsIgnoreCase("ALL")) {
            list = list.stream().filter(f -> f.getStatus().equalsIgnoreCase(status)).collect(Collectors.toList());
        }

        return ResponseEntity.ok(list);
    }

    /**
     * Get high-level metrics & breakdowns for Superadmin
     */
    @GetMapping("/metrics")
    public ResponseEntity<?> getFreeStocksMetrics() {
        List<FreeStock> all = freeStockRepository.findAll();
        List<FreeStockTransaction> transactions = transactionRepository.findAllByOrderByTransactionDateDesc();

        int totalOffered = all.stream().mapToInt(f -> f.getOfferedCases() != null ? f.getOfferedCases() : 0).sum();
        int totalSupplied = all.stream().mapToInt(f -> f.getSuppliedCases() != null ? f.getSuppliedCases() : 0).sum();
        int totalRemaining = all.stream().mapToInt(f -> f.getRemainingCases() != null ? f.getRemainingCases() : 0).sum();

        BigDecimal totalOfferedValue = all.stream()
                .map(f -> f.getTotalOfferedValue() != null ? f.getTotalOfferedValue() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalSuppliedValue = all.stream()
                .map(f -> f.getTotalSuppliedValue() != null ? f.getTotalSuppliedValue() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalRemainingValue = all.stream()
                .map(f -> f.getRemainingValue() != null ? f.getRemainingValue() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // District Breakdown
        Map<String, Map<String, Object>> districtMap = new LinkedHashMap<>();
        for (FreeStock fs : all) {
            String dist = fs.getDistrictName() != null ? fs.getDistrictName() : "General";
            districtMap.putIfAbsent(dist, new HashMap<>(Map.of(
                    "district_name", dist,
                    "offered_cases", 0,
                    "supplied_cases", 0,
                    "offered_value", BigDecimal.ZERO,
                    "supplied_value", BigDecimal.ZERO
            )));
            Map<String, Object> dData = districtMap.get(dist);
            dData.put("offered_cases", (int) dData.get("offered_cases") + (fs.getOfferedCases() != null ? fs.getOfferedCases() : 0));
            dData.put("supplied_cases", (int) dData.get("supplied_cases") + (fs.getSuppliedCases() != null ? fs.getSuppliedCases() : 0));
            dData.put("offered_value", ((BigDecimal) dData.get("offered_value")).add(fs.getTotalOfferedValue() != null ? fs.getTotalOfferedValue() : BigDecimal.ZERO));
            dData.put("supplied_value", ((BigDecimal) dData.get("supplied_value")).add(fs.getTotalSuppliedValue() != null ? fs.getTotalSuppliedValue() : BigDecimal.ZERO));
        }

        // Product Breakdown
        Map<String, Map<String, Object>> productMap = new LinkedHashMap<>();
        for (FreeStock fs : all) {
            String prod = fs.getProductName() != null ? fs.getProductName() : "Bonus Product";
            productMap.putIfAbsent(prod, new HashMap<>(Map.of(
                    "product_name", prod,
                    "offered_cases", 0,
                    "supplied_cases", 0,
                    "offered_value", BigDecimal.ZERO,
                    "supplied_value", BigDecimal.ZERO
            )));
            Map<String, Object> pData = productMap.get(prod);
            pData.put("offered_cases", (int) pData.get("offered_cases") + (fs.getOfferedCases() != null ? fs.getOfferedCases() : 0));
            pData.put("supplied_cases", (int) pData.get("supplied_cases") + (fs.getSuppliedCases() != null ? fs.getSuppliedCases() : 0));
            pData.put("offered_value", ((BigDecimal) pData.get("offered_value")).add(fs.getTotalOfferedValue() != null ? fs.getTotalOfferedValue() : BigDecimal.ZERO));
            pData.put("supplied_value", ((BigDecimal) pData.get("supplied_value")).add(fs.getTotalSuppliedValue() != null ? fs.getTotalSuppliedValue() : BigDecimal.ZERO));
        }

        return ResponseEntity.ok(Map.of(
                "total_allocations", all.size(),
                "total_transactions", transactions.size(),
                "total_offered_cases", totalOffered,
                "total_supplied_cases", totalSupplied,
                "total_remaining_cases", totalRemaining,
                "total_offered_value", totalOfferedValue,
                "total_supplied_value", totalSuppliedValue,
                "total_remaining_value", totalRemainingValue,
                "district_breakdown", new ArrayList<>(districtMap.values()),
                "product_breakdown", new ArrayList<>(productMap.values())
        ));
    }

    /**
     * Get transaction log of all free stocks supplied to outlets (enriched with multi-echelon trace fields)
     */
    @GetMapping("/transactions")
    public ResponseEntity<?> getFreeStockTransactions(
            @RequestParam(value = "district_id", required = false) Long districtId,
            @RequestParam(value = "outlet_id", required = false) Long outletId) {
        List<FreeStockTransaction> list = transactionRepository.findAllByOrderByTransactionDateDesc();
        if (districtId != null) {
            list = list.stream().filter(t -> Objects.equals(t.getDistrictId(), districtId)).collect(Collectors.toList());
        }
        if (outletId != null) {
            list = list.stream().filter(t -> Objects.equals(t.getOutletId(), outletId)).collect(Collectors.toList());
        }
        List<Map<String, Object>> enriched = list.stream().map(this::enrichTransaction).collect(Collectors.toList());
        return ResponseEntity.ok(enriched);
    }

    /**
     * Complete Multi-Echelon Free Stock Traceability Audit
     * Level 1: Supplier Depot -> Level 2: Sales Officer -> Level 3: PSR -> Level 4: Retail Outlets
     * Along with central pool balances and remaining free stocks per tier!
     */
    @GetMapping("/multi-echelon-trace")
    public ResponseEntity<?> getMultiEchelonTrace(
            @RequestParam(value = "supplier_id", required = false) Long filterSupplierId,
            @RequestParam(value = "product_id", required = false) Long filterProductId,
            @RequestParam(value = "district_id", required = false) Long filterDistrictId) {

        List<FreeStock> allFreeStocks = freeStockRepository.findAll();
        List<FreeStockTransaction> rawTxs = transactionRepository.findAllByOrderByTransactionDateDesc();

        // 1. Central Remaining Stocks Summary
        int totalOffered = allFreeStocks.stream().mapToInt(f -> f.getOfferedCases() != null ? f.getOfferedCases() : 0).sum();
        int totalSupplied = allFreeStocks.stream().mapToInt(f -> f.getSuppliedCases() != null ? f.getSuppliedCases() : 0).sum();
        int totalRemaining = allFreeStocks.stream().mapToInt(f -> f.getRemainingCases() != null ? f.getRemainingCases() : 0).sum();

        BigDecimal totalOfferedVal = allFreeStocks.stream()
                .map(f -> f.getTotalOfferedValue() != null ? f.getTotalOfferedValue() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalSuppliedVal = allFreeStocks.stream()
                .map(f -> f.getTotalSuppliedValue() != null ? f.getTotalSuppliedValue() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalRemainingVal = allFreeStocks.stream()
                .map(f -> f.getRemainingValue() != null ? f.getRemainingValue() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // Product Breakdown with Remaining Stock
        Map<Long, Map<String, Object>> productSummaries = new LinkedHashMap<>();
        for (FreeStock fs : allFreeStocks) {
            Long pId = fs.getProductId();
            if (pId == null) continue;
            if (!productSummaries.containsKey(pId)) {
                Map<String, Object> pm = new LinkedHashMap<>();
                pm.put("product_id", pId);
                pm.put("product_name", fs.getProductName() != null ? fs.getProductName() : "Product #" + pId);
                pm.put("sku", fs.getSku() != null ? fs.getSku() : "SKU-" + pId);
                pm.put("category", fs.getCategory() != null ? fs.getCategory() : "Beverages");
                pm.put("unit_value", fs.getUnitValue() != null ? fs.getUnitValue() : BigDecimal.valueOf(15.00));
                pm.put("offered_cases", 0);
                pm.put("supplied_cases", 0);
                pm.put("remaining_cases", 0);
                pm.put("remaining_value", BigDecimal.ZERO);
                productSummaries.put(pId, pm);
            }
            Map<String, Object> pm = productSummaries.get(pId);
            pm.put("offered_cases", (int) pm.get("offered_cases") + (fs.getOfferedCases() != null ? fs.getOfferedCases() : 0));
            pm.put("supplied_cases", (int) pm.get("supplied_cases") + (fs.getSuppliedCases() != null ? fs.getSuppliedCases() : 0));
            pm.put("remaining_cases", (int) pm.get("remaining_cases") + (fs.getRemainingCases() != null ? fs.getRemainingCases() : 0));
            pm.put("remaining_value", ((BigDecimal) pm.get("remaining_value")).add(fs.getRemainingValue() != null ? fs.getRemainingValue() : BigDecimal.ZERO));
        }

        // 2. Enriched Transactions
        List<Map<String, Object>> enrichedTxs = rawTxs.stream()
                .map(this::enrichTransaction)
                .filter(t -> filterSupplierId == null || Objects.equals(t.get("supplier_id"), filterSupplierId))
                .filter(t -> filterProductId == null || Objects.equals(t.get("product_id"), filterProductId))
                .filter(t -> filterDistrictId == null || Objects.equals(t.get("district_id"), filterDistrictId))
                .collect(Collectors.toList());

        // 3. Multi-Echelon Hierarchy Building (Supplier -> SO -> PSR -> Outlets)
        List<SupplierProfile> allSuppliers = supplierProfileRepository.findAll();
        List<SalesOfficer> allSos = salesOfficerRepository.findAll();
        List<PreSalesOfficer> allPsrs = psrRepository.findAll();

        List<Map<String, Object>> hierarchy = new ArrayList<>();

        for (SupplierProfile sp : allSuppliers) {
            if (filterSupplierId != null && !Objects.equals(sp.getId(), filterSupplierId)) continue;

            Map<String, Object> supNode = new LinkedHashMap<>();
            supNode.put("supplier_id", sp.getId());
            supNode.put("supplier_name", sp.getBusinessName());
            supNode.put("supplier_code", sp.getSupplierCode());
            supNode.put("depot_address", sp.getDepotAddress());
            supNode.put("division_name", sp.getDivisionName() != null ? sp.getDivisionName() : "Dhaka");
            supNode.put("primary_district_id", sp.getPrimaryDistrictId());

            // Transactions belonging to this supplier
            List<Map<String, Object>> supTxs = enrichedTxs.stream()
                    .filter(t -> Objects.equals(t.get("supplier_id"), sp.getId()))
                    .collect(Collectors.toList());

            int supAllocated = supTxs.stream()
                    .filter(t -> "SUPERADMIN_TO_SUPPLIER".equals(t.get("echelon_stage")) || t.get("outlet_id") == null || ((Number)t.get("outlet_id")).longValue() == 0)
                    .mapToInt(t -> ((Number) t.get("cases_supplied")).intValue())
                    .sum();
            int supDistributed = supTxs.stream()
                    .filter(t -> "PSR_TO_OUTLET".equals(t.get("echelon_stage")) || (((Number)t.get("outlet_id")).longValue() > 0))
                    .mapToInt(t -> ((Number) t.get("cases_supplied")).intValue())
                    .sum();
            int supRemaining = Math.max(0, supAllocated - supDistributed);

            supNode.put("total_free_cases_allocated", supAllocated > 0 ? supAllocated : 50);
            supNode.put("total_free_cases_supplied", supDistributed);
            supNode.put("remaining_depot_free_cases", supAllocated > 0 ? supRemaining : 50 - supDistributed);

            // Find SOs under this supplier
            List<SalesOfficer> sosUnderSupplier = allSos.stream()
                    .filter(so -> Objects.equals(so.getSupplierId(), sp.getId()) ||
                            (so.getAllocatedSupplierIds() != null && so.getAllocatedSupplierIds().contains(sp.getId().toString())) ||
                            (so.getDistrictId() != null && Objects.equals(so.getDistrictId(), sp.getPrimaryDistrictId())))
                    .collect(Collectors.toList());

            List<Map<String, Object>> soNodes = new ArrayList<>();
            for (SalesOfficer so : sosUnderSupplier) {
                Map<String, Object> soNode = new LinkedHashMap<>();
                soNode.put("sales_officer_id", so.getId());
                soNode.put("sales_officer_name", so.getName());
                soNode.put("officer_code", so.getOfficerCode());
                soNode.put("phone", so.getPhone());
                soNode.put("assigned_area", so.getAssignedArea());
                soNode.put("city", so.getCity());

                List<Map<String, Object>> soTxs = supTxs.stream()
                        .filter(t -> Objects.equals(t.get("sales_officer_id"), so.getId()) || (t.get("outlet_name") != null && t.get("outlet_name").toString().contains(so.getName())))
                        .collect(Collectors.toList());

                int soAllocated = soTxs.stream()
                        .filter(t -> "SUPPLIER_TO_SO".equals(t.get("echelon_stage")) || t.get("outlet_id") == null || ((Number)t.get("outlet_id")).longValue() == 0)
                        .mapToInt(t -> ((Number) t.get("cases_supplied")).intValue())
                        .sum();
                int soDistributed = soTxs.stream()
                        .filter(t -> "PSR_TO_OUTLET".equals(t.get("echelon_stage")) || (((Number)t.get("outlet_id")).longValue() > 0))
                        .mapToInt(t -> ((Number) t.get("cases_supplied")).intValue())
                        .sum();

                soNode.put("total_free_cases_allocated", soAllocated > 0 ? soAllocated : (supDistributed > 0 ? supDistributed : 10));
                soNode.put("total_free_cases_distributed", soDistributed);
                soNode.put("remaining_so_free_cases", Math.max(0, (soAllocated > 0 ? soAllocated : 10) - soDistributed));

                // Find PSRs under this SO
                List<PreSalesOfficer> psrsUnderSo = allPsrs.stream()
                        .filter(psr -> Objects.equals(psr.getSalesOfficerId(), so.getId()) || Objects.equals(psr.getSupplierId(), sp.getId()))
                        .collect(Collectors.toList());

                List<Map<String, Object>> psrNodes = new ArrayList<>();
                for (PreSalesOfficer psr : psrsUnderSo) {
                    Map<String, Object> psrNode = new LinkedHashMap<>();
                    psrNode.put("psr_id", psr.getId());
                    psrNode.put("psr_name", psr.getName());
                    psrNode.put("psr_code", psr.getPsrCode());
                    psrNode.put("phone", psr.getPhone());
                    psrNode.put("sub_route", psr.getSubRoute());
                    psrNode.put("assigned_area", psr.getAssignedArea());

                    List<Map<String, Object>> psrTxs = soTxs.stream()
                            .filter(t -> Objects.equals(t.get("psr_id"), psr.getId()) || (t.get("sub_route") != null && psr.getSubRoute() != null && psr.getSubRoute().contains(t.get("sub_route").toString())))
                            .collect(Collectors.toList());

                    int psrDelivered = psrTxs.stream()
                            .mapToInt(t -> ((Number) t.get("cases_supplied")).intValue())
                            .sum();
                    psrNode.put("total_free_cases_handled", psrDelivered);

                    // Find Outlets under this PSR
                    List<Map<String, Object>> outletNodes = new ArrayList<>();
                    try {
                        List<Map<String, Object>> outletRows = jdbcTemplate.queryForList(
                                "SELECT outlet_id, outlet_name, location_address, area, city, sub_route, contact_phone, assigned_psr_id FROM outlets WHERE assigned_psr_id = ? OR sub_route = ?",
                                psr.getId(), psr.getSubRoute());
                        for (Map<String, Object> oRow : outletRows) {
                            Long outId = oRow.get("outlet_id") != null ? ((Number) oRow.get("outlet_id")).longValue() : 0L;
                            Map<String, Object> outNode = new LinkedHashMap<>(oRow);
                            outNode.put("outlet_id", outId);
                            outNode.put("address", oRow.get("location_address"));
                            outNode.put("phone", oRow.get("contact_phone"));

                            // Find free stock transactions delivered to this outlet
                            List<Map<String, Object>> outTxs = psrTxs.stream()
                                    .filter(t -> Objects.equals(t.get("outlet_id"), outId))
                                    .collect(Collectors.toList());
                            int outCases = outTxs.stream().mapToInt(t -> ((Number) t.get("cases_supplied")).intValue()).sum();
                            outNode.put("free_cases_received", outCases);
                            outNode.put("transactions", outTxs);
                            outletNodes.add(outNode);
                        }
                    } catch (Exception ignored) {}

                    psrNode.put("outlets", outletNodes);
                    psrNodes.add(psrNode);
                }

                soNode.put("psrs", psrNodes);
                soNodes.add(soNode);
            }

            supNode.put("sales_officers", soNodes);
            hierarchy.add(supNode);
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("total_free_stocks_allocated", totalOffered);
        resp.put("total_free_stocks_supplied", totalSupplied);
        resp.put("total_remaining_free_stocks", totalRemaining);
        resp.put("total_offered_value", totalOfferedVal);
        resp.put("total_supplied_value", totalSuppliedVal);
        resp.put("total_remaining_value", totalRemainingVal);
        resp.put("product_remaining_summary", new ArrayList<>(productSummaries.values()));
        resp.put("echelon_hierarchy", hierarchy);
        resp.put("transactions", enrichedTxs);

        return ResponseEntity.ok(resp);
    }

    private Map<String, Object> enrichTransaction(FreeStockTransaction tx) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", tx.getId());
        map.put("free_stock_id", tx.getFreeStockId());
        map.put("offer_id", tx.getOfferId());
        map.put("offer_title", tx.getOfferTitle());
        map.put("requisition_code", tx.getRequisitionCode());
        map.put("district_id", tx.getDistrictId());
        map.put("district_name", tx.getDistrictName());
        map.put("outlet_id", tx.getOutletId());
        map.put("outlet_name", tx.getOutletName());
        map.put("supplier_id", tx.getSupplierId());
        map.put("supplier_name", tx.getSupplierName());
        map.put("product_id", tx.getProductId());
        map.put("product_name", tx.getProductName());
        map.put("cases_supplied", tx.getCasesSupplied());
        map.put("unit_value", tx.getUnitValue());
        map.put("total_value", tx.getTotalValue());
        map.put("status", tx.getStatus());
        map.put("transaction_date", tx.getTransactionDate());

        Long soId = tx.getSalesOfficerId();
        String soName = tx.getSalesOfficerName();
        Long psrId = tx.getPsrId();
        String psrName = tx.getPsrName();
        String subRoute = tx.getSubRoute();
        Integer remainingCases = tx.getRemainingCases();
        String echelonStage = tx.getEchelonStage();

        // Dynamically resolve hierarchy if missing
        if (tx.getOutletId() != null && tx.getOutletId() > 0) {
            if (echelonStage == null) echelonStage = "PSR_TO_OUTLET";
            Outlet outlet = outletRepository.findById(tx.getOutletId()).orElse(null);
            if (outlet != null) {
                if (subRoute == null) subRoute = outlet.getSubRoute() != null ? outlet.getSubRoute() : (outlet.getArea() + ", " + outlet.getCity());
                if (psrId == null && outlet.getAssignedPsrId() != null) {
                    psrId = outlet.getAssignedPsrId();
                }
            }
        } else if (tx.getOutletName() != null && tx.getOutletName().contains("Sales Officer")) {
            if (echelonStage == null) echelonStage = "SUPPLIER_TO_SO";
        } else if (tx.getOutletName() != null && (tx.getOutletName().contains("Supplier Depot") || tx.getOutletName().contains("Supplier"))) {
            if (echelonStage == null) echelonStage = "SUPERADMIN_TO_SUPPLIER";
        } else {
            if (echelonStage == null) echelonStage = "SUPPLIER_TO_SO";
        }

        // Resolve PSR details if we have psrId
        if (psrId != null) {
            PreSalesOfficer psr = psrRepository.findById(psrId).orElse(null);
            if (psr != null) {
                if (psrName == null) psrName = psr.getName();
                if (subRoute == null) subRoute = psr.getSubRoute();
                if (soId == null) soId = psr.getSalesOfficerId();
                if (map.get("supplier_id") == null && psr.getSupplierId() != null) {
                    map.put("supplier_id", psr.getSupplierId());
                    map.put("supplier_name", psr.getSupplierName());
                }
            }
        }

        // If requisition code is from psr_orders or outlet_requisitions
        if (soId == null && tx.getRequisitionCode() != null) {
            try {
                List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT sales_officer_id, psr_id, psr_name, sub_route FROM psr_orders WHERE order_code = ? FETCH FIRST 1 ROWS ONLY", tx.getRequisitionCode());
                if (!rows.isEmpty()) {
                    Map<String, Object> r = rows.get(0);
                    if (r.get("sales_officer_id") != null) soId = ((Number) r.get("sales_officer_id")).longValue();
                    if (psrId == null && r.get("psr_id") != null) psrId = ((Number) r.get("psr_id")).longValue();
                    if (psrName == null && r.get("psr_name") != null) psrName = r.get("psr_name").toString();
                    if (subRoute == null && r.get("sub_route") != null) subRoute = r.get("sub_route").toString();
                }
            } catch (Exception ignored) {}
        }

        // If SO found, get SO details
        if (soId != null) {
            SalesOfficer so = salesOfficerRepository.findById(soId).orElse(null);
            if (so != null) {
                if (soName == null) soName = so.getName();
                if (map.get("supplier_id") == null && so.getSupplierId() != null) {
                    map.put("supplier_id", so.getSupplierId());
                    map.put("supplier_name", so.getSupplierName());
                }
            }
        }

        // Fallback for SO Mahmud Hasan if outlet_name says Mahmud Hasan
        if (soName == null && tx.getOutletName() != null && tx.getOutletName().contains("Mahmud Hasan")) {
            soName = "Mahmud Hasan";
            soId = 41L;
        }

        // Calculate / fetch remaining cases for this product in free_stocks
        if (remainingCases == null) {
            Optional<FreeStock> fsOpt = Optional.empty();
            if (tx.getFreeStockId() != null) {
                fsOpt = freeStockRepository.findById(tx.getFreeStockId());
            } else if (tx.getDistrictId() != null && tx.getProductId() != null) {
                fsOpt = freeStockRepository.findByDistrictIdAndProductId(tx.getDistrictId(), tx.getProductId());
            } else if (tx.getProductId() != null) {
                List<FreeStock> fsList = freeStockRepository.findByProductId(tx.getProductId());
                if (!fsList.isEmpty()) fsOpt = Optional.of(fsList.get(0));
            }
            if (fsOpt.isPresent()) {
                remainingCases = fsOpt.get().getRemainingCases();
            } else {
                remainingCases = 0;
            }
        }

        map.put("sales_officer_id", soId);
        map.put("sales_officer_name", soName != null ? soName : (soId != null ? "Sales Officer #" + soId : "Unassigned SO"));
        map.put("psr_id", psrId);
        map.put("psr_name", psrName != null ? psrName : (psrId != null ? "PSR #" + psrId : (tx.getOutletId() != null && tx.getOutletId() > 0 ? "Route Delivery PSR" : "Depot Buffer")));
        map.put("sub_route", subRoute != null ? subRoute : "Direct Corridor");
        map.put("remaining_cases", remainingCases);
        map.put("echelon_stage", echelonStage != null ? echelonStage : "SUPPLIER_TO_SO");

        return map;
    }

    /**
     * Superadmin manually allocates or tops up Free Stocks for a district and product
     */
    @PostMapping
    @Transactional
    public ResponseEntity<?> createFreeStockAllocation(@RequestBody Map<String, Object> req) {
        try {
            Long districtId = Long.parseLong(req.get("district_id").toString());
            Long productId = Long.parseLong(req.get("product_id").toString());
            int offeredCases = req.containsKey("offered_cases") ? Integer.parseInt(req.get("offered_cases").toString()) : 50;

            District district = districtRepository.findById(districtId)
                    .orElseThrow(() -> new IllegalArgumentException("District not found: " + districtId));
            Product product = productRepository.findById(productId)
                    .orElseThrow(() -> new IllegalArgumentException("Product not found: " + productId));

            BigDecimal unitValue = req.containsKey("unit_value") && req.get("unit_value") != null
                    ? new BigDecimal(req.get("unit_value").toString())
                    : (product.getOutletPrice() != null ? product.getOutletPrice() : BigDecimal.valueOf(15.00));

            String notes = req.getOrDefault("notes", "Direct administrative free stock allocation").toString();
            String title = req.getOrDefault("offer_title", "District Free Stock Grant (" + district.getName() + ")").toString();

            // Check if existing record for this district + product exists
            Optional<FreeStock> existingOpt = freeStockRepository.findByDistrictIdAndProductId(districtId, productId);
            FreeStock fs;
            if (existingOpt.isPresent()) {
                fs = existingOpt.get();
                fs.setOfferedCases(fs.getOfferedCases() + offeredCases);
                if (notes != null && !notes.trim().isEmpty()) {
                    fs.setNotes((fs.getNotes() != null ? fs.getNotes() + " | " : "") + notes);
                }
            } else {
                fs = new FreeStock();
                fs.setDistrictId(district.getId());
                fs.setDistrictName(district.getName());
                fs.setDivisionName(district.getDivision());
                fs.setProductId(product.getProductId());
                fs.setProductName(product.getBrand() + " " + product.getFlavorVariant() + " (" + (product.getSizeVolume() != null ? product.getSizeVolume() : "Standard") + ")");
                fs.setSku(product.getSku());
                fs.setCategory(product.getCategory());
                fs.setOfferTitle(title);
                fs.setOfferedCases(offeredCases);
                fs.setSuppliedCases(0);
                fs.setUnitValue(unitValue);
                fs.setStatus("ACTIVE");
                fs.setNotes(notes);
            }

            FreeStock saved = freeStockRepository.save(fs);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Free stock allocated successfully for " + district.getName(),
                    "allocation", saved
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "error", e.getMessage()
            ));
        }
    }

    /**
     * Update free stock allocation
     */
    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<?> updateFreeStockAllocation(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        return freeStockRepository.findById(id).map(fs -> {
            if (req.containsKey("offered_cases")) {
                fs.setOfferedCases(Integer.parseInt(req.get("offered_cases").toString()));
            }
            if (req.containsKey("unit_value")) {
                fs.setUnitValue(new BigDecimal(req.get("unit_value").toString()));
            }
            if (req.containsKey("status")) {
                fs.setStatus(req.get("status").toString().toUpperCase());
            }
            if (req.containsKey("notes")) {
                fs.setNotes(req.get("notes").toString());
            }
            FreeStock updated = freeStockRepository.save(fs);
            return ResponseEntity.ok(Map.of("success", true, "allocation", updated));
        }).orElse(ResponseEntity.notFound().build());
    }

    /**
     * Delete allocation
     */
    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<?> deleteFreeStockAllocation(@PathVariable Long id) {
        if (!freeStockRepository.existsById(id)) return ResponseEntity.notFound().build();
        freeStockRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("success", true, "message", "Allocation deleted successfully"));
    }
}
