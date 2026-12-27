package com.fizzdrop.controller;

import com.fizzdrop.entity.*;
import com.fizzdrop.repository.*;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final ProductRepository productRepository;
    private final OutletRepository outletRepository;
    private final ShopInventoryRepository inventoryRepository;
    private final SupplierProfileRepository supplierProfileRepository;
    private final SupplierTransactionRepository transactionRepository;
    private final CentralInventoryRepository centralInventoryRepository;
    private final DistrictInventoryRepository districtInventoryRepository;
    private final DistrictRepository districtRepository;
    private final SalesOfficerRepository salesOfficerRepository;
    private final PreSalesOfficerRepository preSalesOfficerRepository;
    private final JdbcTemplate jdbcTemplate;

    private static Map<String, Object> cachedCommercialLogs = null;
    private static long lastCommercialLogsFetch = 0;
    private static final long COMMERCIAL_CACHE_MS = 60000;

    public static void invalidateCommercialLogsCache() {
        cachedCommercialLogs = null;
        lastCommercialLogsFetch = 0;
    }

    public AdminController(ProductRepository productRepository,
                           OutletRepository outletRepository,
                           ShopInventoryRepository inventoryRepository,
                           SupplierProfileRepository supplierProfileRepository,
                           SupplierTransactionRepository transactionRepository,
                           CentralInventoryRepository centralInventoryRepository,
                           DistrictInventoryRepository districtInventoryRepository,
                           DistrictRepository districtRepository,
                           SalesOfficerRepository salesOfficerRepository,
                           PreSalesOfficerRepository preSalesOfficerRepository,
                           JdbcTemplate jdbcTemplate) {
        this.productRepository = productRepository;
        this.outletRepository = outletRepository;
        this.inventoryRepository = inventoryRepository;
        this.supplierProfileRepository = supplierProfileRepository;
        this.transactionRepository = transactionRepository;
        this.centralInventoryRepository = centralInventoryRepository;
        this.districtInventoryRepository = districtInventoryRepository;
        this.districtRepository = districtRepository;
        this.salesOfficerRepository = salesOfficerRepository;
        this.preSalesOfficerRepository = preSalesOfficerRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getAdminStats() {
        Map<String, Object> stats = new HashMap<>();
        long totalProducts = productRepository.count();
        long totalBranches = outletRepository.count();

        // Calculate low stock items (< 20) via single aggregated query
        Map<Long, Integer> stockByProduct = new HashMap<>();
        try {
            jdbcTemplate.query("SELECT product_id, COALESCE(SUM(stock_quantity), 0) as total_qty FROM shop_inventory GROUP BY product_id",
                    (rs) -> {
                        stockByProduct.put(rs.getLong("product_id"), rs.getInt("total_qty"));
                    });
        } catch (Exception ignored) {}

        long lowStockCount = productRepository.findAll().stream()
                .filter(p -> stockByProduct.getOrDefault(p.getProductId(), 0) < 20)
                .count();

        stats.put("totalProducts", totalProducts);
        stats.put("totalBranches", totalBranches);
        stats.put("lowStockCount", lowStockCount);
        stats.put("pendingRestocks", 0);

        Map<String, Object> dbStatus = new HashMap<>();
        dbStatus.put("connected", true);
        dbStatus.put("engine", "Relational Database Engine");
        stats.put("dbStatus", dbStatus);

        return ResponseEntity.ok(stats);
    }

    /**
     * Comprehensive Commercial, Stock, Pricing & Profit Logs for Superadmin
     * Supports filtering by Supplier, Sales Officer, PSR, Outlet, Product, and Date Range.
     */
    @GetMapping("/commercial-logs")
    public ResponseEntity<Map<String, Object>> getCommercialLogs(
            @RequestParam(required = false) Long supplierId,
            @RequestParam(required = false) Long salesOfficerId,
            @RequestParam(required = false) Long psrId,
            @RequestParam(required = false) Long outletId,
            @RequestParam(required = false) Long productId,
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate
    ) {
        boolean isUnfiltered = (supplierId == null && salesOfficerId == null && psrId == null &&
                outletId == null && productId == null &&
                (startDate == null || startDate.trim().isEmpty()) &&
                (endDate == null || endDate.trim().isEmpty()));

        long now = System.currentTimeMillis();
        if (isUnfiltered && cachedCommercialLogs != null && (now - lastCommercialLogsFetch) < COMMERCIAL_CACHE_MS) {
            return ResponseEntity.ok(cachedCommercialLogs);
        }

        List<Product> allProducts = productRepository.findAll();
        List<Outlet> allOutlets = outletRepository.findAll();
        List<SupplierProfile> allSuppliers = supplierProfileRepository.findAll();
        List<SalesOfficer> allSalesOfficers = salesOfficerRepository.findAll();
        List<PreSalesOfficer> allPsrs = preSalesOfficerRepository.findAll();

        // Map outlets to suppliers based on covered_district_ids
        Map<Long, Long> outletToSupplierMap = new HashMap<>();
        Map<Long, String> outletToSupplierNameMap = new HashMap<>();

        for (Outlet o : allOutlets) {
            Long oDistId = o.getDistrictId() != null ? o.getDistrictId() : 1L;
            SupplierProfile matchedSupplier = null;

            for (SupplierProfile sp : allSuppliers) {
                if (sp.getCoveredDistrictIds() != null) {
                    List<String> distIds = Arrays.asList(sp.getCoveredDistrictIds().split(","));
                    if (distIds.contains(String.valueOf(oDistId))) {
                        matchedSupplier = sp;
                        break;
                    }
                }
                if (matchedSupplier == null && sp.getPrimaryDistrictId() != null && sp.getPrimaryDistrictId().equals(oDistId)) {
                    matchedSupplier = sp;
                    break;
                }
            }

            // Fallback by division/city if not mapped by district ID
            if (matchedSupplier == null && o.getCity() != null) {
                for (SupplierProfile sp : allSuppliers) {
                    if (sp.getDivisionName() != null && sp.getDivisionName().equalsIgnoreCase(o.getCity())) {
                        matchedSupplier = sp;
                        break;
                    }
                }
            }

            if (matchedSupplier != null) {
                outletToSupplierMap.put(o.getOutletId(), matchedSupplier.getId());
                outletToSupplierNameMap.put(o.getOutletId(), matchedSupplier.getBusinessName());
            } else if (!allSuppliers.isEmpty()) {
                // Default fallback to first active supplier
                outletToSupplierMap.put(o.getOutletId(), allSuppliers.get(0).getId());
                outletToSupplierNameMap.put(o.getOutletId(), allSuppliers.get(0).getBusinessName());
            }
        }

        // 1b. Build Enriched PSR list with product sales breakdown
        List<Map<String, Object>> enrichedPsrs = new ArrayList<>();
        int grandPsrCasesSold = 0;
        double grandPsrRevenue = 0.0;

        // Pre-fetch PSR sales across all PSRs in a single grouped query
        Map<Long, List<Map<String, Object>>> psrSalesByPsrId = new HashMap<>();
        try {
            StringBuilder allPsrSalesSql = new StringBuilder(
                "SELECT po.psr_id, po.product_id, po.product_name, " +
                "  COALESCE(SUM(po.quantity), 0) AS total_cases_sold, " +
                "  COALESCE(SUM(po.total_amount), 0.0) AS total_amount, " +
                "  COUNT(*) AS orders_count " +
                "FROM psr_orders po " +
                "WHERE po.status != 'CANCELLED'"
            );
            List<Object> pspAllParams = new ArrayList<>();
            if (productId != null) {
                allPsrSalesSql.append(" AND po.product_id = ?");
                pspAllParams.add(productId);
            }
            if (outletId != null) {
                allPsrSalesSql.append(" AND po.outlet_id = ?");
                pspAllParams.add(outletId);
            }
            if (startDate != null && !startDate.trim().isEmpty()) {
                allPsrSalesSql.append(" AND TO_CHAR(po.created_at, 'YYYY-MM-DD') >= ?");
                pspAllParams.add(startDate.trim());
            }
            if (endDate != null && !endDate.trim().isEmpty()) {
                allPsrSalesSql.append(" AND TO_CHAR(po.created_at, 'YYYY-MM-DD') <= ?");
                pspAllParams.add(endDate.trim());
            }
            allPsrSalesSql.append(" GROUP BY po.psr_id, po.product_id, po.product_name ORDER BY total_cases_sold DESC");
            List<Map<String, Object>> allPsrSalesRows = jdbcTemplate.queryForList(allPsrSalesSql.toString(), pspAllParams.toArray());
            for (Map<String, Object> row : allPsrSalesRows) {
                if (row.get("psr_id") != null) {
                    Long pId = ((Number) row.get("psr_id")).longValue();
                    psrSalesByPsrId.computeIfAbsent(pId, k -> new ArrayList<>()).add(row);
                }
            }
        } catch (Exception ex) {
            System.err.println("[Commercial Logs] Batch PSR sales query error: " + ex.getMessage());
        }

        for (PreSalesOfficer psr : allPsrs) {
            Map<String, Object> psrMap = new HashMap<>();
            psrMap.put("id", psr.getId());
            psrMap.put("psr_code", psr.getPsrCode());
            psrMap.put("name", psr.getName());
            psrMap.put("phone", psr.getPhone());
            psrMap.put("email", psr.getEmail());
            psrMap.put("sales_officer_id", psr.getSalesOfficerId());
            psrMap.put("sub_route", psr.getSubRoute());
            psrMap.put("assigned_area", psr.getAssignedArea());
            psrMap.put("status", psr.getStatus());
            psrMap.put("target_cases", psr.getTargetCases() != null ? psr.getTargetCases() : 0);
            psrMap.put("target_sku_ounces", psr.getTargetSkuOunces());
            psrMap.put("target_product_id", psr.getTargetProductId());
            psrMap.put("target_notes", psr.getTargetNotes());

            SalesOfficer so = allSalesOfficers.stream()
                    .filter(s -> s.getId().equals(psr.getSalesOfficerId()))
                    .findFirst()
                    .orElse(null);
            psrMap.put("sales_officer_name", so != null ? so.getName() : "Unassigned");
            psrMap.put("sales_officer_code", so != null ? so.getOfficerCode() : "N/A");
            Long supId = so != null ? so.getSupplierId() : 1L;
            psrMap.put("supplier_id", supId);
            SupplierProfile sp = allSuppliers.stream().filter(s -> s.getId().equals(supId)).findFirst().orElse(null);
            psrMap.put("supplier_name", sp != null ? sp.getBusinessName() : "Regional Supplier Hub");

            // Assigned Outlets
            List<Map<String, Object>> assignedShops = allOutlets.stream()
                    .filter(o -> Objects.equals(o.getAssignedPsrId(), psr.getId()))
                    .map(o -> {
                        Map<String, Object> sm = new HashMap<>();
                        sm.put("outlet_id", o.getOutletId());
                        sm.put("outlet_name", o.getOutletName());
                        sm.put("branch_name", o.getBranchName());
                        sm.put("franchise_name", o.getFranchiseName());
                        sm.put("city", o.getCity());
                        sm.put("sub_route", o.getSubRoute());
                        return sm;
                    }).collect(Collectors.toList());
            psrMap.put("assigned_outlets", assignedShops);
            psrMap.put("assigned_outlets_count", assignedShops.size());

            // Product sales by this PSR from pre-batched map
            List<Map<String, Object>> productSales = psrSalesByPsrId.getOrDefault(psr.getId(), Collections.emptyList());
            int totalCases = 0;
            double totalRev = 0.0;
            int totalOrders = 0;
            for (Map<String, Object> psRow : productSales) {
                totalCases += ((Number) psRow.getOrDefault("total_cases_sold", 0)).intValue();
                totalRev += ((Number) psRow.getOrDefault("total_amount", 0.0)).doubleValue();
                totalOrders += ((Number) psRow.getOrDefault("orders_count", 0)).intValue();
            }

            psrMap.put("product_sales", productSales);
            psrMap.put("total_cases_sold", totalCases);
            psrMap.put("total_revenue", totalRev);
            psrMap.put("total_orders_count", totalOrders);

            // Calculate achieved target cases
            int achieved = 0;
            if (psr.getTargetProductId() != null && psr.getTargetProductId() > 0) {
                for (Map<String, Object> ps : productSales) {
                    if (Objects.equals(ps.get("product_id"), psr.getTargetProductId())) {
                        achieved = ((Number) ps.getOrDefault("total_cases_sold", 0)).intValue();
                        break;
                    }
                }
            } else {
                achieved = totalCases;
            }
            psrMap.put("achieved_cases", achieved);
            int targetCases = psr.getTargetCases() != null ? psr.getTargetCases() : 0;
            double progressPct = targetCases > 0 ? Math.min(100.0, Math.round((achieved * 100.0 / targetCases) * 10.0) / 10.0) : 0.0;
            psrMap.put("target_progress_pct", progressPct);

            enrichedPsrs.add(psrMap);
            grandPsrCasesSold += totalCases;
            grandPsrRevenue += totalRev;
        }

        // 1c. Build Enriched Sales Officers list
        List<Map<String, Object>> enrichedSalesOfficers = new ArrayList<>();
        for (SalesOfficer so : allSalesOfficers) {
            Map<String, Object> soMap = new HashMap<>();
            soMap.put("id", so.getId());
            soMap.put("officer_code", so.getOfficerCode());
            soMap.put("name", so.getName());
            soMap.put("phone", so.getPhone());
            soMap.put("email", so.getEmail());
            soMap.put("supplier_id", so.getSupplierId());
            SupplierProfile sp = allSuppliers.stream().filter(s -> s.getId().equals(so.getSupplierId())).findFirst().orElse(null);
            soMap.put("supplier_name", sp != null ? sp.getBusinessName() : "Regional Supplier Hub");
            soMap.put("district_id", so.getDistrictId());
            soMap.put("city", so.getCity());
            soMap.put("assigned_area", so.getAssignedArea());
            soMap.put("status", so.getStatus());
            soMap.put("monthly_target", so.getMonthlyTarget());

            // PSRs under this Sales Officer
            List<Map<String, Object>> soPsrs = enrichedPsrs.stream()
                    .filter(p -> Objects.equals(p.get("sales_officer_id"), so.getId()))
                    .collect(Collectors.toList());
            soMap.put("psrs", soPsrs);
            soMap.put("psr_count", soPsrs.size());

            int soCasesSold = soPsrs.stream().mapToInt(p -> ((Number) p.getOrDefault("total_cases_sold", 0)).intValue()).sum();
            double soRev = soPsrs.stream().mapToDouble(p -> ((Number) p.getOrDefault("total_revenue", 0.0)).doubleValue()).sum();
            int soOrders = soPsrs.stream().mapToInt(p -> ((Number) p.getOrDefault("total_orders_count", 0)).intValue()).sum();
            soMap.put("total_cases_sold", soCasesSold);
            soMap.put("total_revenue", soRev);
            soMap.put("total_orders_count", soOrders);

            // Outlets under this SO's area or assigned to this SO's PSRs
            Set<Long> soPsrIdSet = soPsrs.stream().map(p -> ((Number) p.get("id")).longValue()).collect(Collectors.toSet());
            List<Outlet> soOutlets = allOutlets.stream().filter(o -> {
                if (o.getAssignedPsrId() != null && soPsrIdSet.contains(o.getAssignedPsrId())) return true;
                if (so.getAssignedArea() != null && o.getArea() != null && o.getArea().equalsIgnoreCase(so.getAssignedArea())) return true;
                return false;
            }).collect(Collectors.toList());
            soMap.put("outlets_count", soOutlets.size());

            enrichedSalesOfficers.add(soMap);
        }

        // 1. Build Suppliers list with pre-batched queries
        Map<Long, Double> procurementSpentBySupplier = new HashMap<>();
        try {
            List<Map<String, Object>> spentRows = jdbcTemplate.queryForList(
                "SELECT supplier_id, COALESCE(SUM(total_amount - COALESCE(refund_amount, 0)), 0) AS total_spent " +
                "FROM stock_requisitions WHERE status != 'REJECTED' GROUP BY supplier_id"
            );
            for (Map<String, Object> row : spentRows) {
                if (row.get("supplier_id") != null) {
                    procurementSpentBySupplier.put(((Number) row.get("supplier_id")).longValue(), ((Number) row.getOrDefault("total_spent", 0.0)).doubleValue());
                }
            }
        } catch (Exception ignored) {}

        Map<Long, Map<String, Object>> depotInvByDistrict = new HashMap<>();
        try {
            List<Map<String, Object>> invGroupRows = jdbcTemplate.queryForList(
                "SELECT di.district_id, " +
                "COALESCE(SUM(di.current_stock), 0) as total_units, " +
                "COALESCE(SUM(di.current_stock * COALESCE(p.supplier_price, p.base_price, 0)), 0) as total_value " +
                "FROM district_inventory di " +
                "JOIN products p ON di.product_id = p.product_id " +
                "GROUP BY di.district_id"
            );
            for (Map<String, Object> row : invGroupRows) {
                if (row.get("district_id") != null) {
                    depotInvByDistrict.put(((Number) row.get("district_id")).longValue(), row);
                }
            }
        } catch (Exception ignored) {}

        Map<Long, Map<String, Object>> outletPnlMap = new HashMap<>();
        try {
            List<Map<String, Object>> pnlGroupRows = jdbcTemplate.queryForList(
                "SELECT r.outlet_id, " +
                "COALESCE(SUM(COALESCE(r.total_amount, r.quantity * COALESCE(r.unit_price, p.outlet_price, 0))), 0) AS rev, " +
                "COALESCE(SUM(r.quantity * COALESCE(p.supplier_price, p.base_price, 0)), 0) AS cogs, " +
                "COALESCE(SUM(GREATEST(0.0, COALESCE(r.total_amount, r.quantity * COALESCE(r.unit_price, p.outlet_price, 0)) - (r.quantity * COALESCE(p.supplier_price, p.base_price, 0)))), 0) AS profit " +
                "FROM outlet_requisitions r " +
                "JOIN products p ON r.product_id = p.product_id " +
                "WHERE r.status IN ('COMPLETED', 'DISPATCHED') GROUP BY r.outlet_id"
            );
            for (Map<String, Object> row : pnlGroupRows) {
                if (row.get("outlet_id") != null) {
                    outletPnlMap.put(((Number) row.get("outlet_id")).longValue(), row);
                }
            }
        } catch (Exception ignored) {}

        Map<Long, Double> txRevBySupplier = new HashMap<>();
        Map<Long, Double> txProfitBySupplier = new HashMap<>();
        try {
            List<Map<String, Object>> txRows = jdbcTemplate.queryForList(
                "SELECT supplier_id, " +
                "COALESCE(SUM(amount), 0) AS total_tx_rev, " +
                "COALESCE(SUM(CASE WHEN type = 'OUTLET_SALE' THEN amount " +
                "                  WHEN type = 'SO_BUFFER_SALE' THEN amount * 0.15 " +
                "                  ELSE amount * 0.15 END), 0) AS total_profit " +
                "FROM supplier_transactions WHERE type IN ('OUTLET_SALE', 'SO_BUFFER_SALE', 'WHOLESALE_SALE') AND status = 'COMPLETED' GROUP BY supplier_id"
            );
            for (Map<String, Object> row : txRows) {
                if (row.get("supplier_id") != null) {
                    Long sId = ((Number) row.get("supplier_id")).longValue();
                    txRevBySupplier.put(sId, ((Number) row.getOrDefault("total_tx_rev", 0.0)).doubleValue());
                    txProfitBySupplier.put(sId, ((Number) row.getOrDefault("total_profit", 0.0)).doubleValue());
                }
            }
        } catch (Exception ignored) {}

        Map<Long, List<Map<String, Object>>> stocksByDistrict = new HashMap<>();
        try {
            List<Map<String, Object>> allDistrictStocks = jdbcTemplate.queryForList(
                "SELECT di.district_id, di.product_id, p.brand, p.flavor_variant, p.size_volume, p.packaging, p.sku, " +
                "di.current_stock, di.reserved_stock, " +
                "COALESCE(p.supplier_price, p.base_price, 0) as unit_price, " +
                "(di.current_stock * COALESCE(p.supplier_price, p.base_price, 0)) as total_value " +
                "FROM district_inventory di " +
                "JOIN products p ON di.product_id = p.product_id " +
                "ORDER BY di.current_stock DESC, p.brand ASC"
            );
            for (Map<String, Object> row : allDistrictStocks) {
                if (row.get("district_id") != null) {
                    Long distId = ((Number) row.get("district_id")).longValue();
                    stocksByDistrict.computeIfAbsent(distId, k -> new ArrayList<>()).add(row);
                }
            }
        } catch (Exception ignored) {}

        List<Map<String, Object>> supplierList = new ArrayList<>();
        for (SupplierProfile sp : allSuppliers) {
            Map<String, Object> sMap = new HashMap<>();
            sMap.put("supplier_id", sp.getId());
            sMap.put("supplier_name", sp.getBusinessName());
            sMap.put("business_name", sp.getBusinessName());
            sMap.put("division_name", sp.getDivisionName());
            sMap.put("phone_number", sp.getPhoneNumber());
            sMap.put("wallet_balance", sp.getWalletBalance() != null ? sp.getWalletBalance() : java.math.BigDecimal.ZERO);
            sMap.put("depot_address", sp.getDepotAddress());
            sMap.put("trade_license_number", sp.getTradeLicenseNumber());
            sMap.put("bank_name", sp.getBankName());
            sMap.put("bank_account_number", sp.getBankAccountNumber());
            sMap.put("bank_account_name", sp.getBankAccountName());
            sMap.put("mobile_banking_number", sp.getMobileBankingNumber());

            List<Map<String, Object>> underOutlets = new ArrayList<>();
            for (Outlet o : allOutlets) {
                if (Objects.equals(outletToSupplierMap.get(o.getOutletId()), sp.getId())) {
                    Map<String, Object> oSummary = new HashMap<>();
                    oSummary.put("outlet_id", o.getOutletId());
                    oSummary.put("outlet_name", o.getOutletName());
                    oSummary.put("location_address", o.getLocationAddress());
                    oSummary.put("city", o.getCity());
                    oSummary.put("supplier_id", sp.getId());
                    oSummary.put("supplier_name", sp.getBusinessName());
                    underOutlets.add(oSummary);
                }
            }
            sMap.put("outlets", underOutlets);
            sMap.put("outlets_count", underOutlets.size());
            sMap.put("outlet_count", underOutlets.size());

            // Calculate Supplier P&L from pre-batched maps
            double spProcurementSpent = procurementSpentBySupplier.getOrDefault(sp.getId(), 0.0);

            double spDepotInventoryValue = 0.0;
            int spDepotInventoryUnits = 0;
            if (sp.getPrimaryDistrictId() != null) {
                Map<String, Object> invRow = depotInvByDistrict.get(sp.getPrimaryDistrictId());
                if (invRow != null) {
                    spDepotInventoryUnits = ((Number) invRow.getOrDefault("total_units", 0)).intValue();
                    spDepotInventoryValue = ((Number) invRow.getOrDefault("total_value", 0.0)).doubleValue();
                }
            }

            double spWholesaleRevenue = 0.0;
            double spWholesaleCogs = 0.0;
            double spWholesaleGrossProfit = 0.0;

            for (Map<String, Object> oItem : underOutlets) {
                Long oId = ((Number) oItem.get("outlet_id")).longValue();
                Map<String, Object> pnlRow = outletPnlMap.get(oId);
                if (pnlRow != null) {
                    spWholesaleRevenue += ((Number) pnlRow.getOrDefault("rev", 0.0)).doubleValue();
                    spWholesaleCogs += ((Number) pnlRow.getOrDefault("cogs", 0.0)).doubleValue();
                    spWholesaleGrossProfit += ((Number) pnlRow.getOrDefault("profit", 0.0)).doubleValue();
                }
            }

            Double txRev = txRevBySupplier.get(sp.getId());
            Double txProfit = txProfitBySupplier.get(sp.getId());
            if (txRev != null && txRev > 0) {
                if (spWholesaleRevenue < txRev) {
                    spWholesaleRevenue = txRev;
                }
            }
            if (txProfit != null && txProfit > 0) {
                if (spWholesaleGrossProfit < txProfit) {
                    spWholesaleGrossProfit = txProfit;
                }
            }
            if (spWholesaleGrossProfit <= 0.0 && spWholesaleRevenue > 0.0) {
                spWholesaleGrossProfit = spWholesaleRevenue * 0.15;
            }

            double spMarginPct = spWholesaleRevenue > 0 ? (spWholesaleGrossProfit / spWholesaleRevenue) * 100.0 : 0.0;

            Map<String, Object> pnlMap = new HashMap<>();
            pnlMap.put("procurement_spent", spProcurementSpent);
            pnlMap.put("wholesale_revenue", spWholesaleRevenue);
            pnlMap.put("wholesale_cogs", spWholesaleCogs);
            pnlMap.put("wholesale_gross_profit", spWholesaleGrossProfit);
            pnlMap.put("profit_margin_pct", Math.round(spMarginPct * 100.0) / 100.0);
            pnlMap.put("depot_inventory_value", spDepotInventoryValue);
            pnlMap.put("depot_inventory_units", spDepotInventoryUnits);
            pnlMap.put("net_cash_flow", spWholesaleRevenue - spProcurementSpent);

            sMap.put("financial_pnl", pnlMap);
            sMap.put("procurement_spent", spProcurementSpent);
            sMap.put("wholesale_revenue", spWholesaleRevenue);
            sMap.put("wholesale_gross_profit", spWholesaleGrossProfit);
            sMap.put("profit_margin_pct", Math.round(spMarginPct * 100.0) / 100.0);
            sMap.put("depot_inventory_value", spDepotInventoryValue);
            sMap.put("depot_inventory_units", spDepotInventoryUnits);
            sMap.put("total_available_stock", spDepotInventoryUnits);

            // Fetch available stock breakdown per product in supplier's regional depot
            List<Map<String, Object>> supplierStocks = sp.getPrimaryDistrictId() != null
                    ? stocksByDistrict.getOrDefault(sp.getPrimaryDistrictId(), Collections.emptyList())
                    : Collections.emptyList();
            sMap.put("available_stocks", supplierStocks);

            // Attach Sales Officers & PSRs to Supplier
            List<Map<String, Object>> supOfficers = enrichedSalesOfficers.stream()
                    .filter(o -> Objects.equals(o.get("supplier_id"), sp.getId()))
                    .collect(Collectors.toList());
            sMap.put("sales_officers", supOfficers);
            sMap.put("sales_officers_count", supOfficers.size());

            List<Map<String, Object>> supPsrs = enrichedPsrs.stream()
                    .filter(p -> Objects.equals(p.get("supplier_id"), sp.getId()))
                    .collect(Collectors.toList());
            sMap.put("psrs", supPsrs);
            sMap.put("psrs_count", supPsrs.size());

            int supPsrCases = supPsrs.stream().mapToInt(p -> ((Number) p.getOrDefault("total_cases_sold", 0)).intValue()).sum();
            double supPsrRev = supPsrs.stream().mapToDouble(p -> ((Number) p.getOrDefault("total_revenue", 0.0)).doubleValue()).sum();
            sMap.put("total_psr_cases_sold", supPsrCases);
            sMap.put("total_psr_revenue", supPsrRev);

            supplierList.add(sMap);
        }

        // Build enriched outlets list with mapped supplier info
        List<Map<String, Object>> enrichedOutlets = new ArrayList<>();
        for (Outlet o : allOutlets) {
            Map<String, Object> oMap = new HashMap<>();
            oMap.put("outlet_id", o.getOutletId());
            oMap.put("outlet_name", o.getOutletName());
            oMap.put("franchise_name", o.getFranchiseName());
            oMap.put("branch_name", o.getBranchName());
            oMap.put("location_address", o.getLocationAddress());
            oMap.put("city", o.getCity());
            oMap.put("area", o.getArea());
            oMap.put("district_id", o.getDistrictId());
            oMap.put("sub_route", o.getSubRoute());
            oMap.put("assigned_psr_id", o.getAssignedPsrId());
            oMap.put("contact_phone", o.getContactPhone());
            oMap.put("status", o.getStatus());
            oMap.put("supplier_id", outletToSupplierMap.get(o.getOutletId()));
            oMap.put("supplier_name", outletToSupplierNameMap.get(o.getOutletId()));
            enrichedOutlets.add(oMap);
        }

        // Filter targeted outlets
        List<Outlet> targetOutlets = allOutlets.stream().filter(o -> {
            if (outletId != null && !o.getOutletId().equals(outletId)) return false;
            if (supplierId != null && !Objects.equals(outletToSupplierMap.get(o.getOutletId()), supplierId)) return false;
            if (psrId != null && !Objects.equals(o.getAssignedPsrId(), psrId)) return false;
            if (salesOfficerId != null) {
                Set<Long> soPsrIds = allPsrs.stream()
                        .filter(p -> Objects.equals(p.getSalesOfficerId(), salesOfficerId))
                        .map(PreSalesOfficer::getId)
                        .collect(Collectors.toSet());
                boolean assignedToSoPsr = o.getAssignedPsrId() != null && soPsrIds.contains(o.getAssignedPsrId());
                SalesOfficer so = allSalesOfficers.stream().filter(s -> s.getId().equals(salesOfficerId)).findFirst().orElse(null);
                boolean areaMatches = so != null && so.getAssignedArea() != null && o.getArea() != null && o.getArea().equalsIgnoreCase(so.getAssignedArea());
                if (!assignedToSoPsr && !areaMatches) return false;
            }
            return true;
        }).collect(Collectors.toList());

        // Filter targeted products
        List<Product> targetProducts = allProducts.stream().filter(p -> {
            if (productId != null && !p.getProductId().equals(productId)) return false;
            return true;
        }).collect(Collectors.toList());

        // 2. Build Outlet Product Stock, Price & Profit Ledger
        List<Map<String, Object>> outletProductLedger = new ArrayList<>();
        double grandOutletRevenue = 0.0;
        double grandOutletProfit = 0.0;
        int grandUnitsSold = 0;
        int grandShelfStock = 0;

        Map<String, Integer> shopStockMap = inventoryRepository.findAll().stream()
                .collect(Collectors.toMap(si -> si.getBranchId() + "_" + si.getProductId(), ShopInventory::getStockQuantity, (a, b) -> a));

        StringBuilder sqlSalesAll = new StringBuilder("SELECT outlet_id, product_id, COALESCE(SUM(quantity), 0) AS units_sold, COALESCE(SUM(total_amount), 0.0) AS total_revenue FROM outlet_sales WHERE 1=1");
        List<Object> allParams = new ArrayList<>();
        if (startDate != null && !startDate.trim().isEmpty()) {
            sqlSalesAll.append(" AND TO_CHAR(sale_date, 'YYYY-MM-DD') >= ?");
            allParams.add(startDate.trim());
        }
        if (endDate != null && !endDate.trim().isEmpty()) {
            sqlSalesAll.append(" AND TO_CHAR(sale_date, 'YYYY-MM-DD') <= ?");
            allParams.add(endDate.trim());
        }
        sqlSalesAll.append(" GROUP BY outlet_id, product_id");
        Map<String, Map<String, Object>> salesByOutletAndProduct = new HashMap<>();
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(sqlSalesAll.toString(), allParams.toArray());
            for (Map<String, Object> row : rows) {
                String key = row.get("outlet_id") + "_" + row.get("product_id");
                salesByOutletAndProduct.put(key, row);
            }
        } catch (Exception ignored) {}

        for (Outlet o : targetOutlets) {
            Long sId = outletToSupplierMap.get(o.getOutletId());
            String sName = outletToSupplierNameMap.getOrDefault(o.getOutletId(), "Regional Supplier Depot");

            for (Product p : targetProducts) {
                int stock = shopStockMap.getOrDefault(o.getOutletId() + "_" + p.getProductId(), 0);
                grandShelfStock += stock;

                // 3-Tier Prices
                BigDecimal buyRate = p.getSupplierPrice() != null ? p.getSupplierPrice() : (p.getBasePrice() != null ? p.getBasePrice() : BigDecimal.valueOf(25.0));
                BigDecimal outletRate = p.getOutletPrice() != null ? p.getOutletPrice() : buyRate.multiply(BigDecimal.valueOf(1.15)).setScale(2, RoundingMode.HALF_UP);
                BigDecimal retailPrice = p.getRetailPrice() != null ? p.getRetailPrice() : outletRate.multiply(BigDecimal.valueOf(1.15)).setScale(2, RoundingMode.HALF_UP);

                BigDecimal supplierUnitProfit = outletRate.subtract(buyRate);
                BigDecimal outletUnitMargin = retailPrice.subtract(outletRate);
                double marginPercent = retailPrice.compareTo(BigDecimal.ZERO) > 0
                        ? outletUnitMargin.divide(retailPrice, 4, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100)).doubleValue()
                        : 0.0;

                // Sales stats for this outlet + product
                Map<String, Object> resMap = salesByOutletAndProduct.get(o.getOutletId() + "_" + p.getProductId());
                int unitsSold = (resMap != null && resMap.get("units_sold") != null) ? ((Number) resMap.get("units_sold")).intValue() : 0;
                double revenue = (resMap != null && resMap.get("total_revenue") != null) ? ((Number) resMap.get("total_revenue")).doubleValue() : 0.0;

                double outletProfit = outletUnitMargin.multiply(BigDecimal.valueOf(unitsSold)).doubleValue();
                grandUnitsSold += unitsSold;
                grandOutletRevenue += revenue;
                grandOutletProfit += outletProfit;

                Map<String, Object> row = new HashMap<>();
                row.put("outlet_id", o.getOutletId());
                row.put("outlet_name", o.getOutletName());
                row.put("location_address", o.getLocationAddress());
                row.put("city", o.getCity());
                row.put("supplier_id", sId);
                row.put("supplier_name", sName);

                row.put("product_id", p.getProductId());
                row.put("brand", p.getBrand());
                row.put("flavor_variant", p.getFlavorVariant());
                row.put("sku", p.getSku());
                row.put("packaging", p.getPackaging());
                row.put("size_volume", p.getSizeVolume());
                row.put("category", p.getCategory());
                row.put("image_url", "");

                // Commercial Pricing Hierarchy
                row.put("supplier_buy_rate", buyRate);
                row.put("outlet_wholesale_rate", outletRate);
                row.put("retail_customer_mrp", retailPrice);
                row.put("supplier_unit_profit", supplierUnitProfit);
                row.put("outlet_unit_margin", outletUnitMargin);
                row.put("outlet_margin_percent", marginPercent);

                // Stocks & Financial Performance
                row.put("current_shelf_stock", stock);
                row.put("stock_status", stock == 0 ? "OUT_OF_STOCK" : (stock <= 15 ? "LOW_STOCK" : "IN_STOCK"));
                row.put("units_sold", unitsSold);
                row.put("revenue_generated", revenue);
                row.put("outlet_profit_earned", outletProfit);

                outletProductLedger.add(row);
            }
        }

        // 3. Outlet Customer Sales Logs
        StringBuilder salesQuery = new StringBuilder("SELECT s.id, s.sale_code, s.outlet_id, s.product_id, s.product_name, s.quantity, s.unit_price, s.total_amount, s.payment_method, s.customer_notes, s.sale_date, o.outlet_name, o.location_address, p.outlet_price FROM outlet_sales s LEFT JOIN outlets o ON s.outlet_id = o.outlet_id LEFT JOIN products p ON s.product_id = p.product_id WHERE 1=1");
        List<Object> sParams = new ArrayList<>();

        if (outletId != null) {
            salesQuery.append(" AND s.outlet_id = ?");
            sParams.add(outletId);
        } else if (supplierId != null && !targetOutlets.isEmpty()) {
            String inOutlets = targetOutlets.stream().map(o -> String.valueOf(o.getOutletId())).collect(Collectors.joining(","));
            salesQuery.append(" AND s.outlet_id IN (").append(inOutlets).append(")");
        }
        if (productId != null) {
            salesQuery.append(" AND s.product_id = ?");
            sParams.add(productId);
        }
        if (startDate != null && !startDate.trim().isEmpty()) {
            salesQuery.append(" AND TO_CHAR(s.sale_date, 'YYYY-MM-DD') >= ?");
            sParams.add(startDate.trim());
        }
        if (endDate != null && !endDate.trim().isEmpty()) {
            salesQuery.append(" AND TO_CHAR(s.sale_date, 'YYYY-MM-DD') <= ?");
            sParams.add(endDate.trim());
        }
        salesQuery.append(" ORDER BY s.sale_date DESC LIMIT 200");

        List<Map<String, Object>> outletSalesLogs = new ArrayList<>();
        try {
            List<Map<String, Object>> rawSales = jdbcTemplate.queryForList(salesQuery.toString(), sParams.toArray());
            for (Map<String, Object> rs : rawSales) {
                Map<String, Object> saleMap = new HashMap<>(rs);
                int qty = ((Number) rs.getOrDefault("quantity", 1)).intValue();
                double total = ((Number) rs.getOrDefault("total_amount", 0.0)).doubleValue();
                double outPrice = rs.get("outlet_price") != null ? ((Number) rs.get("outlet_price")).doubleValue() : (total / Math.max(1, qty) * 0.85);

                double cost = outPrice * qty;
                double margin = Math.max(0.0, total - cost);
                saleMap.put("sale_id", rs.get("id"));
                saleMap.put("order_code", rs.get("sale_code"));
                saleMap.put("customer_note", rs.get("customer_notes"));
                saleMap.put("outlet_cost_total", cost);
                saleMap.put("outlet_margin_earned", margin);
                saleMap.put("estimated_outlet_profit", margin);
                outletSalesLogs.add(saleMap);
            }
        } catch (Exception ignored) {}

        // 4. Supplier Commercial Transactions & Profit Logs
        StringBuilder txnQuery = new StringBuilder(
            "SELECT t.id, t.transaction_code, t.supplier_id, t.type, t.entry_type, t.amount, t.payment_method, t.reference_code, t.description, t.status, t.created_at, " +
            "sp.business_name AS supplier_name, sp.division_name, " +
            "COALESCE(oreq.outlet_id, 0) AS outlet_id, " +
            "COALESCE(o.outlet_name, '') AS outlet_name " +
            "FROM supplier_transactions t " +
            "LEFT JOIN supplier_profiles sp ON t.supplier_id = sp.id " +
            "LEFT JOIN outlet_requisitions oreq ON t.reference_code = oreq.requisition_code " +
            "LEFT JOIN outlets o ON oreq.outlet_id = o.outlet_id " +
            "WHERE 1=1"
        );
        List<Object> tParams = new ArrayList<>();

        if (supplierId != null) {
            txnQuery.append(" AND t.supplier_id = ?");
            tParams.add(supplierId);
        }
        if (outletId != null) {
            txnQuery.append(" AND (oreq.outlet_id = ? OR t.description LIKE ?)");
            tParams.add(outletId);
            tParams.add("%" + outletId + "%");
        }
        if (startDate != null && !startDate.trim().isEmpty()) {
            txnQuery.append(" AND TO_CHAR(t.created_at, 'YYYY-MM-DD') >= ?");
            tParams.add(startDate.trim());
        }
        if (endDate != null && !endDate.trim().isEmpty()) {
            txnQuery.append(" AND TO_CHAR(t.created_at, 'YYYY-MM-DD') <= ?");
            tParams.add(endDate.trim());
        }
        txnQuery.append(" ORDER BY t.created_at DESC LIMIT 200");

        List<Map<String, Object>> supplierTxnLogs = new ArrayList<>();
        double grandSupplierRevenue = 0.0;
        double grandSupplierProfit = 0.0;

        try {
            List<Map<String, Object>> rawTxns = jdbcTemplate.queryForList(txnQuery.toString(), tParams.toArray());
            for (Map<String, Object> rt : rawTxns) {
                Map<String, Object> tMap = new HashMap<>(rt);
                String type = String.valueOf(rt.get("type")).toUpperCase();
                double amount = ((Number) rt.getOrDefault("amount", 0.0)).doubleValue();
                double profit = 0.0;

                if ("OUTLET_SALE".equalsIgnoreCase(type)) {
                    profit = amount;
                    double rev = amount * 3.5;
                    String desc = String.valueOf(rt.get("description"));
                    if (desc.contains("Profit credited: +৳")) {
                        try {
                            String sub = desc.substring(desc.indexOf("Profit credited: +৳") + 19);
                            profit = Double.parseDouble(sub.trim());
                        } catch (Exception ignored) {}
                    }
                    grandSupplierRevenue += rev;
                    grandSupplierProfit += profit;
                    tMap.put("supplier_profit_earned", profit);
                } else if ("SO_BUFFER_SALE".equalsIgnoreCase(type)) {
                    grandSupplierRevenue += amount;
                    profit = amount * 0.15;
                    grandSupplierProfit += profit;
                    tMap.put("supplier_profit_earned", profit);
                } else if ("WHOLESALE_SALE".equalsIgnoreCase(type) || "OUTLET_SALE_PROFIT".equalsIgnoreCase(type)) {
                    grandSupplierRevenue += amount;
                    profit = amount * 0.15;
                    grandSupplierProfit += profit;
                    tMap.put("supplier_profit_earned", profit);
                }
                tMap.put("transaction_id", rt.get("id"));
                tMap.put("transaction_type", rt.get("type"));
                tMap.put("transaction_date", rt.get("created_at"));
                tMap.put("profit_amount", profit);
                tMap.put("balance_after", rt.getOrDefault("balance_after", 0.0));
                supplierTxnLogs.add(tMap);
            }
        } catch (Exception ex) {
            System.err.println("[Commercial Logs] supplierTxnLogs query error: " + ex.getMessage());
        }

        double sumSuppliersRev = supplierList.stream().mapToDouble(s -> ((Number) s.getOrDefault("wholesale_revenue", 0.0)).doubleValue()).sum();
        double sumSuppliersProfit = supplierList.stream().mapToDouble(s -> ((Number) s.getOrDefault("wholesale_gross_profit", 0.0)).doubleValue()).sum();
        if (grandSupplierRevenue < sumSuppliersRev) {
            grandSupplierRevenue = sumSuppliersRev;
        }
        if (grandSupplierProfit < sumSuppliersProfit) {
            grandSupplierProfit = sumSuppliersProfit;
        }

        // 5. Outlet Requisitions & Dispatches
        StringBuilder reqQuery = new StringBuilder("SELECT r.id, r.requisition_code, r.outlet_id, r.product_id, r.product_name, r.quantity, r.unit_price, r.total_amount, r.urgency, r.status, r.outlet_remarks, r.admin_supplier_notes, r.created_date, o.outlet_name, o.location_address FROM outlet_requisitions r LEFT JOIN outlets o ON r.outlet_id = o.outlet_id WHERE 1=1");
        List<Object> rParams = new ArrayList<>();

        if (outletId != null) {
            reqQuery.append(" AND r.outlet_id = ?");
            rParams.add(outletId);
        } else if (supplierId != null && !targetOutlets.isEmpty()) {
            String inOutlets = targetOutlets.stream().map(o -> String.valueOf(o.getOutletId())).collect(Collectors.joining(","));
            reqQuery.append(" AND r.outlet_id IN (").append(inOutlets).append(")");
        }
        if (productId != null) {
            reqQuery.append(" AND r.product_id = ?");
            rParams.add(productId);
        }
        if (startDate != null && !startDate.trim().isEmpty()) {
            reqQuery.append(" AND TO_CHAR(r.created_date, 'YYYY-MM-DD') >= ?");
            rParams.add(startDate.trim());
        }
        if (endDate != null && !endDate.trim().isEmpty()) {
            reqQuery.append(" AND TO_CHAR(r.created_date, 'YYYY-MM-DD') <= ?");
            rParams.add(endDate.trim());
        }
        reqQuery.append(" ORDER BY r.created_date DESC LIMIT 200");

        List<Map<String, Object>> outletRequisitionLogs = new ArrayList<>();
        try {
            outletRequisitionLogs = jdbcTemplate.queryForList(reqQuery.toString(), rParams.toArray());
        } catch (Exception ignored) {}

        // 6. Central & Depot Stocks
        int totalCentralStock = 0;
        try {
            Integer cs = jdbcTemplate.queryForObject("SELECT COALESCE(SUM(available_stock), 0) FROM central_inventory", Integer.class);
            if (cs != null) totalCentralStock = cs;
        } catch (Exception ignored) {}

        int totalSupplierDepotStock = 0;
        try {
            Integer ds = jdbcTemplate.queryForObject("SELECT COALESCE(SUM(available_cases), 0) FROM district_inventory", Integer.class);
            if (ds != null) totalSupplierDepotStock = ds;
        } catch (Exception ignored) {}

        // 6b. Query Detailed PSR Field Orders Log
        StringBuilder poSql = new StringBuilder(
            "SELECT po.id, po.order_code, po.psr_id, po.psr_name, po.sales_officer_id, " +
            "  so.name AS sales_officer_name, so.officer_code AS sales_officer_code, " +
            "  so.supplier_id, sp.business_name AS supplier_name, " +
            "  po.outlet_id, po.outlet_name, po.sub_route, po.product_id, po.product_name, " +
            "  po.quantity, po.unit_price, po.total_amount, po.urgency, po.status, " +
            "  po.outlet_remarks, po.psr_notes, po.created_at, po.updated_at " +
            "FROM psr_orders po " +
            "LEFT JOIN sales_officers so ON po.sales_officer_id = so.id " +
            "LEFT JOIN supplier_profiles sp ON so.supplier_id = sp.id " +
            "WHERE 1=1"
        );
        List<Object> poParams = new ArrayList<>();
        if (supplierId != null) {
            poSql.append(" AND so.supplier_id = ?");
            poParams.add(supplierId);
        }
        if (salesOfficerId != null) {
            poSql.append(" AND po.sales_officer_id = ?");
            poParams.add(salesOfficerId);
        }
        if (psrId != null) {
            poSql.append(" AND po.psr_id = ?");
            poParams.add(psrId);
        }
        if (outletId != null) {
            poSql.append(" AND po.outlet_id = ?");
            poParams.add(outletId);
        }
        if (productId != null) {
            poSql.append(" AND po.product_id = ?");
            poParams.add(productId);
        }
        if (startDate != null && !startDate.trim().isEmpty()) {
            poSql.append(" AND TO_CHAR(po.created_at, 'YYYY-MM-DD') >= ?");
            poParams.add(startDate.trim());
        }
        if (endDate != null && !endDate.trim().isEmpty()) {
            poSql.append(" AND TO_CHAR(po.created_at, 'YYYY-MM-DD') <= ?");
            poParams.add(endDate.trim());
        }
        poSql.append(" ORDER BY po.id DESC LIMIT 300");

        List<Map<String, Object>> psrOrdersList = new ArrayList<>();
        int filteredPsrCases = 0;
        double filteredPsrRev = 0.0;
        try {
            psrOrdersList = jdbcTemplate.queryForList(poSql.toString(), poParams.toArray());
            for (Map<String, Object> pol : psrOrdersList) {
                filteredPsrCases += ((Number) pol.getOrDefault("quantity", 0)).intValue();
                filteredPsrRev += ((Number) pol.getOrDefault("total_amount", 0.0)).doubleValue();
            }
        } catch (Exception ignored) {}

        // 7. Overall Summary Telemetry
        Map<String, Object> summary = new HashMap<>();
        summary.put("total_retail_revenue", grandOutletRevenue);
        summary.put("total_outlet_gross_profit", grandOutletProfit);
        summary.put("total_wholesale_revenue", grandSupplierRevenue);
        summary.put("total_supplier_gross_profit", grandSupplierProfit);
        summary.put("total_units_sold", grandUnitsSold);
        summary.put("total_shelf_stock_units", grandShelfStock);
        summary.put("total_supplier_depot_stock", totalSupplierDepotStock);
        summary.put("total_central_depot_stock", totalCentralStock);
        summary.put("active_outlets_count", targetOutlets.size());
        summary.put("active_suppliers_count", supplierList.size());
        summary.put("total_psr_cases_sold", filteredPsrCases > 0 ? filteredPsrCases : grandPsrCasesSold);
        summary.put("total_psr_revenue", filteredPsrRev > 0 ? filteredPsrRev : grandPsrRevenue);
        summary.put("total_sales_officers_count", allSalesOfficers.size());
        summary.put("total_psrs_count", allPsrs.size());
        summary.put("total_psr_orders_count", psrOrdersList.size());

        // Query Products Purchased by Suppliers from Superadmin (Stock Requisitions)
        List<Map<String, Object>> supplierPurchasedProducts = new ArrayList<>();
        try {
            String purchaseSql = 
                "SELECT " +
                "  sr.supplier_id, " +
                "  p.product_id, " +
                "  (p.brand || ' ' || p.flavor_variant) AS product_name, " +
                "  p.sku, " +
                "  p.brand, " +
                "  p.flavor_variant, " +
                "  p.size_volume, " +
                "  p.packaging, " +
                "  COALESCE(p.supplier_price, p.base_price, 0) AS unit_supplier_price, " +
                "  COALESCE(p.retail_price, 0) AS retail_price, " +
                "  SUM(COALESCE(sri.approved_quantity, sri.requested_quantity, 0)) AS total_cases_purchased, " +
                "  SUM(COALESCE(sri.approved_quantity, sri.requested_quantity, 0) * COALESCE(p.supplier_price, p.base_price, 0)) AS total_purchase_spent, " +
                "  COUNT(DISTINCT sr.id) AS orders_count, " +
                "  MAX(sr.created_at) AS last_purchase_date, " +
                "  COALESCE(di.current_stock, 0) AS current_depot_stock " +
                "FROM stock_requisitions sr " +
                "JOIN stock_requisition_items sri ON sr.id = sri.requisition_id " +
                "JOIN products p ON sri.product_id = p.product_id " +
                "LEFT JOIN district_inventory di ON di.product_id = p.product_id AND di.district_id = sr.district_id " +
                "GROUP BY sr.supplier_id, p.product_id, p.sku, p.brand, p.flavor_variant, p.size_volume, p.packaging, p.supplier_price, p.base_price, p.retail_price, di.current_stock " +
                "ORDER BY total_cases_purchased DESC";
            supplierPurchasedProducts = jdbcTemplate.queryForList(purchaseSql);
        } catch (Exception ex) {
            System.err.println("[Commercial Logs] Failed to query supplier purchased products: " + ex.getMessage());
        }

        // Query Individual Supplier Purchase Ledger (each requisition line item from Superadmin)
        List<Map<String, Object>> supplierPurchaseLedger = new ArrayList<>();
        try {
            String ledgerSql =
                "SELECT " +
                "  sr.id AS requisition_id, " +
                "  sr.requisition_code, " +
                "  sr.supplier_id, " +
                "  COALESCE(sp.supplier_code, 'SUP-' || sr.supplier_id) AS supplier_code, " +
                "  COALESCE(sp.business_name, 'Supplier #' || sr.supplier_id) AS supplier_name, " +
                "  COALESCE(d.name, 'Dhaka') AS district_name, " +
                "  p.product_id, " +
                "  (p.brand || ' ' || p.flavor_variant) AS product_name, " +
                "  p.sku, " +
                "  p.brand, " +
                "  p.category, " +
                "  p.packaging, " +
                "  p.size_volume, " +
                "  (CASE WHEN UPPER(sr.status) = 'PENDING' THEN COALESCE(sri.requested_quantity, 0) ELSE COALESCE(sri.approved_quantity, sri.requested_quantity, 0) END) AS quantity, " +
                "  COALESCE(dpp.supplier_price, p.supplier_price, p.base_price, 0) AS unit_price, " +
                "  ((CASE WHEN UPPER(sr.status) = 'PENDING' THEN COALESCE(sri.requested_quantity, 0) ELSE COALESCE(sri.approved_quantity, sri.requested_quantity, 0) END) * COALESCE(dpp.supplier_price, p.supplier_price, p.base_price, 0)) AS total_price, " +
                "  sr.status, " +
                "  sr.created_at AS purchase_date " +
                "FROM stock_requisitions sr " +
                "JOIN stock_requisition_items sri ON sr.id = sri.requisition_id " +
                "JOIN products p ON sri.product_id = p.product_id " +
                "LEFT JOIN supplier_profiles sp ON sr.supplier_id = sp.id " +
                "LEFT JOIN districts d ON COALESCE(sr.district_id, sp.primary_district_id) = d.id " +
                "LEFT JOIN district_product_pricing dpp ON dpp.district_id = COALESCE(sr.district_id, sp.primary_district_id) AND dpp.product_id = p.product_id " +
                "ORDER BY sr.created_at DESC, sr.id DESC";
            supplierPurchaseLedger = jdbcTemplate.queryForList(ledgerSql);
        } catch (Exception ex) {
            System.err.println("[Commercial Logs] Failed to query supplier purchase ledger: " + ex.getMessage());
        }

        // Query Available Stocks Across All Individual Suppliers
        List<Map<String, Object>> allSupplierStocks = new ArrayList<>();
        try {
            String allStocksSql =
                "SELECT sp.id as supplier_id, sp.business_name as supplier_name, sp.primary_district_id, " +
                "  di.product_id, p.brand, p.flavor_variant, p.size_volume, p.packaging, p.sku, " +
                "  di.current_stock, di.reserved_stock, " +
                "  COALESCE(p.supplier_price, p.base_price, 0) as unit_price, " +
                "  (di.current_stock * COALESCE(p.supplier_price, p.base_price, 0)) as total_value " +
                "FROM supplier_profiles sp " +
                "JOIN district_inventory di ON sp.primary_district_id = di.district_id " +
                "JOIN products p ON di.product_id = p.product_id " +
                "ORDER BY sp.id ASC, di.current_stock DESC, p.brand ASC";
            allSupplierStocks = jdbcTemplate.queryForList(allStocksSql);
        } catch (Exception ex) {
            System.err.println("[Commercial Logs] Failed to query all supplier stocks: " + ex.getMessage());
        }

        // Lightweight product options without heavy base64 strings
        List<Map<String, Object>> productSummaries = allProducts.stream().map(p -> {
            Map<String, Object> pm = new HashMap<>();
            pm.put("product_id", p.getProductId());
            pm.put("brand", p.getBrand());
            pm.put("flavor_variant", p.getFlavorVariant());
            pm.put("sku", p.getSku());
            pm.put("retail_price", p.getRetailPrice());
            pm.put("outlet_price", p.getOutletPrice());
            pm.put("supplier_price", p.getSupplierPrice());
            pm.put("packaging", p.getPackaging());
            pm.put("size_volume", p.getSizeVolume());
            pm.put("category", p.getCategory());
            return pm;
        }).collect(Collectors.toList());

        Map<String, Object> response = new HashMap<>();
        response.put("summary", summary);
        response.put("suppliers", supplierList);
        response.put("sales_officers", enrichedSalesOfficers);
        response.put("psrs", enrichedPsrs);
        response.put("psr_orders", psrOrdersList);
        response.put("outlets", enrichedOutlets);
        response.put("products", productSummaries);
        response.put("outlet_product_ledger", outletProductLedger);
        response.put("outlet_sales_logs", outletSalesLogs);
        response.put("supplier_transactions", supplierTxnLogs);
        response.put("outlet_requisitions", outletRequisitionLogs);
        response.put("supplier_purchased_products", supplierPurchasedProducts);
        response.put("supplier_purchase_ledger", supplierPurchaseLedger);
        response.put("all_supplier_inventory", allSupplierStocks);

        if (isUnfiltered) {
            cachedCommercialLogs = response;
            lastCommercialLogsFetch = System.currentTimeMillis();
        }

        return ResponseEntity.ok(response);
    }

    /**
     * Superadmin 4-Tier Stock Tracking Matrix:
     * Tracks exact stock quantities given to each Supplier, Sales Officer (SO), PSR, and Outlet.
     */
    @GetMapping("/stock-tracking")
    public ResponseEntity<Map<String, Object>> getSuperadminStockTracking() {
        Map<String, Object> result = new LinkedHashMap<>();

        // 1. Suppliers: approved stock given via stock_requisitions + current depot stock in district_inventory
        List<Map<String, Object>> suppliersOut = new ArrayList<>();
        try {
            List<Map<String, Object>> supProfiles = jdbcTemplate.queryForList(
                "SELECT id, supplier_code, business_name, division_name, primary_district_id FROM supplier_profiles ORDER BY id ASC"
            );
            List<Map<String, Object>> supReqItems = jdbcTemplate.queryForList(
                "SELECT sr.supplier_id, sri.product_id, COALESCE(p.brand, '') || ' ' || COALESCE(p.flavor_variant, '') AS product_name, " +
                "COALESCE(p.sku, '') AS sku, SUM(COALESCE(sri.approved_quantity, 0)) AS cases_given " +
                "FROM stock_requisition_items sri " +
                "JOIN stock_requisitions sr ON sri.requisition_id = sr.id " +
                "LEFT JOIN products p ON sri.product_id = p.product_id " +
                "WHERE UPPER(sr.status) IN ('APPROVED', 'PARTIALLY_APPROVED') " +
                "GROUP BY sr.supplier_id, sri.product_id, p.brand, p.flavor_variant, p.sku"
            );
            Map<Long, Integer> depotByDist = new HashMap<>();
            try {
                List<Map<String, Object>> distStocks = jdbcTemplate.queryForList(
                    "SELECT district_id, COALESCE(SUM(available_stock), 0) AS depot_stock FROM district_inventory GROUP BY district_id"
                );
                for (Map<String, Object> ds : distStocks) {
                    if (ds.get("district_id") != null) {
                        depotByDist.put(((Number) ds.get("district_id")).longValue(), ((Number) ds.get("depot_stock")).intValue());
                    }
                }
            } catch (Exception ignored) {}
            Map<Long, List<Map<String, Object>>> prodsBySup = new HashMap<>();
            for (Map<String, Object> row : supReqItems) {
                if (row.get("supplier_id") == null) continue;
                Long sid = ((Number) row.get("supplier_id")).longValue();
                prodsBySup.computeIfAbsent(sid, k -> new ArrayList<>()).add(row);
            }
            for (Map<String, Object> sp : supProfiles) {
                Long sid = ((Number) sp.get("id")).longValue();
                Long distId = sp.get("primary_district_id") != null ? ((Number) sp.get("primary_district_id")).longValue() : null;
                List<Map<String, Object>> pList = prodsBySup.getOrDefault(sid, List.of());
                int totalGiven = pList.stream().mapToInt(r -> ((Number) r.getOrDefault("cases_given", 0)).intValue()).sum();
                Map<String, Object> entry = new LinkedHashMap<>();
                entry.put("id", sid);
                entry.put("code", sp.get("supplier_code"));
                entry.put("name", sp.get("business_name"));
                entry.put("division", sp.get("division_name"));
                entry.put("total_cases_given", totalGiven);
                entry.put("current_depot_cases", distId != null ? depotByDist.getOrDefault(distId, 0) : 0);
                entry.put("products", pList);
                suppliersOut.add(entry);
            }
        } catch (Exception ignored) {}

        // 2. Sales Officers (SO): stock purchased/given, distributed, and current stock
        List<Map<String, Object>> soOut = new ArrayList<>();
        try {
            List<Map<String, Object>> soList = jdbcTemplate.queryForList(
                "SELECT id, officer_code, name, assigned_area, city FROM sales_officers ORDER BY id ASC"
            );
            List<Map<String, Object>> soInv = jdbcTemplate.queryForList(
                "SELECT soi.sales_officer_id, soi.product_id, COALESCE(p.brand, '') || ' ' || COALESCE(p.flavor_variant, '') AS product_name, " +
                "COALESCE(p.sku, '') AS sku, COALESCE(soi.current_stock, 0) AS current_stock, " +
                "COALESCE(soi.total_purchased, 0) AS total_purchased, COALESCE(soi.total_distributed, 0) AS total_distributed " +
                "FROM sales_officer_inventory soi LEFT JOIN products p ON soi.product_id = p.product_id"
            );
            Map<Long, List<Map<String, Object>>> prodsBySo = new HashMap<>();
            for (Map<String, Object> row : soInv) {
                if (row.get("sales_officer_id") == null) continue;
                Long soId = ((Number) row.get("sales_officer_id")).longValue();
                prodsBySo.computeIfAbsent(soId, k -> new ArrayList<>()).add(row);
            }
            for (Map<String, Object> so : soList) {
                Long soId = ((Number) so.get("id")).longValue();
                List<Map<String, Object>> pList = prodsBySo.getOrDefault(soId, List.of());
                int totalPurchased = pList.stream().mapToInt(r -> ((Number) r.getOrDefault("total_purchased", 0)).intValue()).sum();
                int totalDistributed = pList.stream().mapToInt(r -> ((Number) r.getOrDefault("total_distributed", 0)).intValue()).sum();
                int currentStock = pList.stream().mapToInt(r -> ((Number) r.getOrDefault("current_stock", 0)).intValue()).sum();
                Map<String, Object> entry = new LinkedHashMap<>();
                entry.put("id", soId);
                entry.put("code", so.get("officer_code"));
                entry.put("name", so.get("name"));
                entry.put("area", so.get("assigned_area"));
                entry.put("city", so.get("city"));
                entry.put("total_purchased", totalPurchased);
                entry.put("total_distributed", totalDistributed);
                entry.put("current_stock", currentStock);
                entry.put("products", pList);
                soOut.add(entry);
            }
        } catch (Exception ignored) {}

        // 3. PSRs: stock ordered / handled per PSR
        List<Map<String, Object>> psrOut = new ArrayList<>();
        try {
            List<Map<String, Object>> psrList = jdbcTemplate.queryForList(
                "SELECT id, psr_code, name, assigned_area, sub_route FROM pre_sales_officers ORDER BY id ASC"
            );
            List<Map<String, Object>> psrOrders = jdbcTemplate.queryForList(
                "SELECT po.psr_id, po.product_id, COALESCE(p.brand || ' ' || p.flavor_variant, po.product_name) AS product_name, " +
                "SUM(COALESCE(po.quantity, 0)) AS cases, COUNT(*) AS orders_count " +
                "FROM psr_orders po LEFT JOIN products p ON po.product_id = p.product_id " +
                "GROUP BY po.psr_id, po.product_id, p.brand, p.flavor_variant, po.product_name"
            );
            Map<Long, List<Map<String, Object>>> prodsByPsr = new HashMap<>();
            for (Map<String, Object> row : psrOrders) {
                if (row.get("psr_id") == null) continue;
                Long pid = ((Number) row.get("psr_id")).longValue();
                prodsByPsr.computeIfAbsent(pid, k -> new ArrayList<>()).add(row);
            }
            for (Map<String, Object> psr : psrList) {
                Long pid = ((Number) psr.get("id")).longValue();
                List<Map<String, Object>> pList = prodsByPsr.getOrDefault(pid, List.of());
                int totalCases = pList.stream().mapToInt(r -> ((Number) r.getOrDefault("cases", 0)).intValue()).sum();
                int ordersCount = pList.stream().mapToInt(r -> ((Number) r.getOrDefault("orders_count", 0)).intValue()).sum();
                Map<String, Object> entry = new LinkedHashMap<>();
                entry.put("id", pid);
                entry.put("code", psr.get("psr_code"));
                entry.put("name", psr.get("name"));
                entry.put("area", psr.get("assigned_area"));
                entry.put("sub_route", psr.get("sub_route"));
                entry.put("total_cases", totalCases);
                entry.put("orders_count", ordersCount);
                entry.put("products", pList);
                psrOut.add(entry);
            }
        } catch (Exception ignored) {}

        // 4. Outlets: current stock allocated per outlet
        List<Map<String, Object>> outletsOut = new ArrayList<>();
        try {
            List<Map<String, Object>> outletList = jdbcTemplate.queryForList(
                "SELECT outlet_id, outlet_name, area, city FROM outlets ORDER BY outlet_id ASC"
            );
            List<Map<String, Object>> shopInv = jdbcTemplate.queryForList(
                "SELECT si.branch_id, si.product_id, COALESCE(p.brand, '') || ' ' || COALESCE(p.flavor_variant, '') AS product_name, " +
                "COALESCE(p.sku, '') AS sku, COALESCE(si.stock_quantity, 0) AS stock_quantity " +
                "FROM shop_inventory si LEFT JOIN products p ON si.product_id = p.product_id WHERE si.stock_quantity > 0"
            );
            Map<Long, List<Map<String, Object>>> prodsByOutlet = new HashMap<>();
            for (Map<String, Object> row : shopInv) {
                if (row.get("branch_id") == null) continue;
                Long oid = ((Number) row.get("branch_id")).longValue();
                prodsByOutlet.computeIfAbsent(oid, k -> new ArrayList<>()).add(row);
            }
            for (Map<String, Object> o : outletList) {
                Long oid = ((Number) o.get("outlet_id")).longValue();
                List<Map<String, Object>> pList = prodsByOutlet.getOrDefault(oid, List.of());
                int totalStock = pList.stream().mapToInt(r -> ((Number) r.getOrDefault("stock_quantity", 0)).intValue()).sum();
                Map<String, Object> entry = new LinkedHashMap<>();
                entry.put("id", oid);
                entry.put("name", o.get("outlet_name"));
                entry.put("area", o.get("area"));
                entry.put("city", o.get("city"));
                entry.put("total_stock", totalStock);
                entry.put("products", pList);
                outletsOut.add(entry);
            }
        } catch (Exception ignored) {}

        // 5. Supplier -> SO Sales (from SO requisitions fulfilled by Supplier)
        List<Map<String, Object>> supplierToSo = new ArrayList<>();
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT COALESCE(r.supplier_id, so.supplier_id) AS supplier_id, " +
                "COALESCE(sp.supplier_code, '') AS supplier_code, COALESCE(sp.business_name, 'Central Supplier') AS supplier_name, " +
                "so.id AS so_id, so.officer_code AS so_code, so.name AS so_name, so.assigned_area AS so_area, " +
                "r.product_id, COALESCE(p.brand || ' ' || p.flavor_variant, r.product_name) AS product_name, " +
                "COALESCE(p.sku, '') AS sku, SUM(COALESCE(r.quantity, 0)) AS qty " +
                "FROM outlet_requisitions r " +
                "JOIN sales_officers so ON r.sales_officer_id = so.id " +
                "LEFT JOIN supplier_profiles sp ON COALESCE(r.supplier_id, so.supplier_id) = sp.id " +
                "LEFT JOIN products p ON r.product_id = p.product_id " +
                "WHERE r.sales_officer_id IS NOT NULL " +
                "AND (r.outlet_id IS NULL OR r.requisition_code LIKE 'SO-REQ-%') " +
                "AND UPPER(r.status) IN ('APPROVED', 'DISPATCHED', 'FULFILLED', 'DELIVERED', 'COMPLETED') " +
                "GROUP BY COALESCE(r.supplier_id, so.supplier_id), sp.supplier_code, sp.business_name, " +
                "so.id, so.officer_code, so.name, so.assigned_area, r.product_id, p.brand, p.flavor_variant, r.product_name, p.sku " +
                "ORDER BY sp.business_name ASC, so.name ASC"
            );
            Map<String, Map<String, Object>> grouped = new LinkedHashMap<>();
            for (Map<String, Object> r : rows) {
                Long supId = r.get("supplier_id") != null ? ((Number) r.get("supplier_id")).longValue() : 0L;
                Long soId = ((Number) r.get("so_id")).longValue();
                String key = supId + "_" + soId;
                Map<String, Object> entry = grouped.computeIfAbsent(key, k -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("key", key);
                    m.put("supplier_id", supId);
                    m.put("supplier_code", r.get("supplier_code"));
                    m.put("supplier_name", r.get("supplier_name"));
                    m.put("so_id", soId);
                    m.put("so_code", r.get("so_code"));
                    m.put("so_name", r.get("so_name"));
                    m.put("so_area", r.get("so_area"));
                    m.put("total_cases_sold", 0);
                    m.put("products", new ArrayList<Map<String, Object>>());
                    return m;
                });
                int qty = r.get("qty") != null ? ((Number) r.get("qty")).intValue() : 0;
                entry.put("total_cases_sold", ((Number) entry.get("total_cases_sold")).intValue() + qty);
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> prods = (List<Map<String, Object>>) entry.get("products");
                Map<String, Object> pItem = new LinkedHashMap<>();
                pItem.put("product_id", r.get("product_id"));
                pItem.put("product_name", r.get("product_name"));
                pItem.put("sku", r.get("sku"));
                pItem.put("quantity", qty);
                prods.add(pItem);
            }
            supplierToSo.addAll(grouped.values());
        } catch (Exception ignored) {}

        // 6. SO -> Outlet Sales (from sales_officer_distributions)
        List<Map<String, Object>> soToOutlet = new ArrayList<>();
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT so.id AS so_id, so.officer_code AS so_code, so.name AS so_name, so.assigned_area AS so_area, " +
                "o.outlet_id, o.outlet_name, o.area AS outlet_area, o.city AS outlet_city, " +
                "d.product_id, COALESCE(p.brand || ' ' || p.flavor_variant, 'Product') AS product_name, " +
                "COALESCE(p.sku, '') AS sku, SUM(COALESCE(d.quantity, 0)) AS qty " +
                "FROM sales_officer_distributions d " +
                "JOIN sales_officers so ON d.sales_officer_id = so.id " +
                "JOIN outlets o ON d.outlet_id = o.outlet_id " +
                "LEFT JOIN products p ON d.product_id = p.product_id " +
                "GROUP BY so.id, so.officer_code, so.name, so.assigned_area, " +
                "o.outlet_id, o.outlet_name, o.area, o.city, d.product_id, p.brand, p.flavor_variant, p.sku " +
                "ORDER BY so.name ASC, o.outlet_name ASC"
            );
            Map<String, Map<String, Object>> grouped = new LinkedHashMap<>();
            for (Map<String, Object> r : rows) {
                Long soId = ((Number) r.get("so_id")).longValue();
                Long outId = ((Number) r.get("outlet_id")).longValue();
                String key = soId + "_" + outId;
                Map<String, Object> entry = grouped.computeIfAbsent(key, k -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("key", key);
                    m.put("so_id", soId);
                    m.put("so_code", r.get("so_code"));
                    m.put("so_name", r.get("so_name"));
                    m.put("so_area", r.get("so_area"));
                    m.put("outlet_id", outId);
                    m.put("outlet_name", r.get("outlet_name"));
                    m.put("outlet_area", r.get("outlet_area"));
                    m.put("outlet_city", r.get("outlet_city"));
                    m.put("total_quantity_sold", 0);
                    m.put("products", new ArrayList<Map<String, Object>>());
                    return m;
                });
                int qty = r.get("qty") != null ? ((Number) r.get("qty")).intValue() : 0;
                entry.put("total_quantity_sold", ((Number) entry.get("total_quantity_sold")).intValue() + qty);
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> prods = (List<Map<String, Object>>) entry.get("products");
                Map<String, Object> pItem = new LinkedHashMap<>();
                pItem.put("product_id", r.get("product_id"));
                pItem.put("product_name", r.get("product_name"));
                pItem.put("sku", r.get("sku"));
                pItem.put("quantity", qty);
                prods.add(pItem);
            }
            soToOutlet.addAll(grouped.values());
        } catch (Exception ignored) {}

        result.put("suppliers", suppliersOut);
        result.put("sales_officers", soOut);
        result.put("psrs", psrOut);
        result.put("outlets", outletsOut);
        result.put("supplier_to_so", supplierToSo);
        result.put("so_to_outlet", soToOutlet);
        return ResponseEntity.ok(result);
    }

    /**
     * Daily Login Audit & Report for Superadmin (Supplier, SO, PSR, RSM, ASM).
     * Automatically prunes older days to keep database storage minimal.
     */
    @GetMapping("/login-audit/today")
    public ResponseEntity<Map<String, Object>> getDailyLoginAuditToday() {
        String today = java.time.LocalDate.now().toString();
        try {
            jdbcTemplate.update("DELETE FROM daily_login_audit_logs WHERE log_date < ?", today);
        } catch (Exception ignored) {}

        List<Map<String, Object>> logs = new ArrayList<>();
        try {
            logs = jdbcTemplate.queryForList(
                "SELECT id, log_date, user_key, role_type, user_code, user_name, user_email, " +
                "login_count, first_login_at, last_login_at " +
                "FROM daily_login_audit_logs WHERE log_date = ? " +
                "ORDER BY login_count DESC, last_login_at DESC",
                today
            );
        } catch (Exception ignored) {}

        Map<String, Map<String, Integer>> byRole = new LinkedHashMap<>();
        for (String role : List.of("Supplier", "SO", "PSR", "RSM", "ASM")) {
            Map<String, Integer> stats = new LinkedHashMap<>();
            stats.put("unique_users", 0);
            stats.put("total_logins", 0);
            byRole.put(role, stats);
        }

        int totalLogins = 0;
        for (Map<String, Object> row : logs) {
            String role = row.get("role_type") != null ? row.get("role_type").toString() : "Supplier";
            int cnt = row.get("login_count") != null ? ((Number) row.get("login_count")).intValue() : 0;
            totalLogins += cnt;
            Map<String, Integer> stats = byRole.get(role);
            if (stats != null) {
                stats.put("unique_users", stats.get("unique_users") + 1);
                stats.put("total_logins", stats.get("total_logins") + cnt);
            }
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("date", today);
        resp.put("unique_users", logs.size());
        resp.put("total_logins", totalLogins);
        resp.put("by_role", byRole);
        resp.put("logs", logs);
        return ResponseEntity.ok(resp);
    }

    /**
     * Superadmin Testing Treasury Wallet:
     * Aggregates all supplier stock purchase deposits made to Superadmin along with payment method,
     * reference, and net deposited amounts.
     */
    @GetMapping("/wallet")
    public ResponseEntity<?> getSuperadminWallet() {
        List<Map<String, Object>> rawDeposits = new ArrayList<>();
        try {
            String sql =
                "SELECT " +
                "  sr.id AS requisition_id, " +
                "  sr.requisition_code, " +
                "  sr.invoice_number, " +
                "  sr.supplier_id, " +
                "  COALESCE(sp.business_name, 'Supplier #' || sr.supplier_id) AS supplier_name, " +
                "  COALESCE(sr.payment_method, 'CORPORATE_BANK_TRANSFER') AS payment_method, " +
                "  COALESCE(sr.payment_status, 'AUTHORIZED') AS payment_status, " +
                "  sr.payment_reference, " +
                "  sr.status, " +
                "  COALESCE(sr.total_amount, 0) AS total_amount, " +
                "  sr.fulfilled_amount, " +
                "  COALESCE(sr.refund_amount, 0) AS refund_amount, " +
                "  COALESCE(sr.due_amount, 0) AS due_amount, " +
                "  sr.created_at AS deposit_date, " +
                "  COALESCE(SUM(COALESCE(sri.approved_quantity, sri.requested_quantity, 0)), 0) AS total_cases, " +
                "  COUNT(sri.id) AS items_count " +
                "FROM stock_requisitions sr " +
                "LEFT JOIN supplier_profiles sp ON sr.supplier_id = sp.id " +
                "LEFT JOIN stock_requisition_items sri ON sr.id = sri.requisition_id " +
                "GROUP BY sr.id, sr.requisition_code, sr.invoice_number, sr.supplier_id, sp.business_name, " +
                "  sr.payment_method, sr.payment_status, sr.payment_reference, sr.status, " +
                "  sr.total_amount, sr.fulfilled_amount, sr.refund_amount, sr.due_amount, sr.created_at " +
                "ORDER BY sr.created_at DESC, sr.id DESC";
            rawDeposits = jdbcTemplate.queryForList(sql);
        } catch (Exception ex) {
            System.err.println("[Superadmin Wallet] Failed to query wallet deposits: " + ex.getMessage());
        }

        double walletBalance = 0.0;
        double grossDeposited = 0.0;
        double totalRefunded = 0.0;
        double totalPendingDue = 0.0;
        int totalCases = 0;

        Set<String> paymentMethodSet = new LinkedHashSet<>();
        Map<Long, String> supplierMap = new LinkedHashMap<>();
        List<Map<String, Object>> deposits = new ArrayList<>();

        for (Map<String, Object> row : rawDeposits) {
            String status = row.get("status") != null ? row.get("status").toString() : "PENDING";
            boolean isRejected = "REJECTED".equalsIgnoreCase(status);

            double totalAmt = row.get("total_amount") != null ? ((Number) row.get("total_amount")).doubleValue() : 0.0;
            double fulfilledAmt = row.get("fulfilled_amount") != null ? ((Number) row.get("fulfilled_amount")).doubleValue() : totalAmt;
            double refundAmt = row.get("refund_amount") != null ? ((Number) row.get("refund_amount")).doubleValue() : 0.0;
            double dueAmt = row.get("due_amount") != null ? ((Number) row.get("due_amount")).doubleValue() : 0.0;
            double depositedAmt = isRejected ? 0.0 : Math.max(0.0, fulfilledAmt - refundAmt);
            int cases = row.get("total_cases") != null ? ((Number) row.get("total_cases")).intValue() : 0;

            if (!isRejected) {
                walletBalance += depositedAmt;
                grossDeposited += fulfilledAmt;
                totalRefunded += refundAmt;
                totalPendingDue += dueAmt;
                totalCases += cases;
            }

            String pm = row.get("payment_method") != null ? row.get("payment_method").toString() : "CORPORATE_BANK_TRANSFER";
            paymentMethodSet.add(pm);

            if (row.get("supplier_id") != null) {
                Long sid = ((Number) row.get("supplier_id")).longValue();
                String sname = row.get("supplier_name") != null ? row.get("supplier_name").toString() : ("Supplier #" + sid);
                supplierMap.put(sid, sname);
            }

            Map<String, Object> item = new LinkedHashMap<>(row);
            item.put("deposited_amount", BigDecimal.valueOf(depositedAmt).setScale(2, RoundingMode.HALF_UP));
            deposits.add(item);
        }

        List<Map<String, Object>> suppliersList = new ArrayList<>();
        for (Map.Entry<Long, String> e : supplierMap.entrySet()) {
            Map<String, Object> s = new LinkedHashMap<>();
            s.put("id", e.getKey());
            s.put("name", e.getValue());
            suppliersList.add(s);
        }

        // Include approved supplier product refunds in the ledger and deduct from Superadmin wallet balance
        try {
            List<Map<String, Object>> refRows = jdbcTemplate.queryForList(
                "SELECT id, refund_code, supplier_id, supplier_name, product_name, " +
                "COALESCE(refund_quantity, 0) AS refund_quantity, COALESCE(refund_amount, 0) AS refund_amount, " +
                "COALESCE(decided_at, updated_at, created_at) AS refund_date " +
                "FROM supplier_product_refunds WHERE UPPER(COALESCE(status, '')) = 'APPROVED' ORDER BY id DESC"
            );
            for (Map<String, Object> rr : refRows) {
                long refId = ((Number) rr.get("id")).longValue();
                double refAmt = rr.get("refund_amount") != null ? ((Number) rr.get("refund_amount")).doubleValue() : 0.0;
                int refQty = rr.get("refund_quantity") != null ? ((Number) rr.get("refund_quantity")).intValue() : 0;
                if (refAmt > 0) {
                    walletBalance = Math.max(0.0, walletBalance - refAmt);
                    totalRefunded += refAmt;
                }
                Long sid = rr.get("supplier_id") != null ? ((Number) rr.get("supplier_id")).longValue() : null;
                String sname = rr.get("supplier_name") != null ? rr.get("supplier_name").toString() : ("Supplier #" + sid);
                if (sid != null) supplierMap.put(sid, sname);
                paymentMethodSet.add("SUPERADMIN_REFUND");

                Map<String, Object> refItem = new LinkedHashMap<>();
                refItem.put("requisition_id", -100000L - refId);
                refItem.put("requisition_code", rr.get("refund_code"));
                refItem.put("invoice_number", "Product Refund • " + (rr.get("product_name") != null ? rr.get("product_name").toString() : "Stock"));
                refItem.put("supplier_id", sid);
                refItem.put("supplier_name", sname);
                refItem.put("payment_method", "SUPERADMIN_REFUND");
                refItem.put("payment_status", "REFUNDED");
                refItem.put("payment_reference", rr.get("refund_code"));
                refItem.put("status", "REFUNDED");
                refItem.put("total_cases", 0);
                refItem.put("refund_quantity", refQty);
                refItem.put("entry_type", "REFUND");
                refItem.put("deposit_date", rr.get("refund_date"));
                refItem.put("refund_amount", BigDecimal.valueOf(refAmt).setScale(2, RoundingMode.HALF_UP));
                refItem.put("deposited_amount", BigDecimal.valueOf(-refAmt).setScale(2, RoundingMode.HALF_UP));
                deposits.add(refItem);
            }
            deposits.sort((a, b) -> {
                String da = a.get("deposit_date") != null ? a.get("deposit_date").toString() : "";
                String db = b.get("deposit_date") != null ? b.get("deposit_date").toString() : "";
                return db.compareTo(da);
            });
        } catch (Exception ignored) {}

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("wallet_balance", BigDecimal.valueOf(walletBalance).setScale(2, RoundingMode.HALF_UP));
        resp.put("gross_deposited", BigDecimal.valueOf(grossDeposited).setScale(2, RoundingMode.HALF_UP));
        resp.put("total_refunded", BigDecimal.valueOf(totalRefunded).setScale(2, RoundingMode.HALF_UP));
        resp.put("total_pending_due", BigDecimal.valueOf(totalPendingDue).setScale(2, RoundingMode.HALF_UP));
        resp.put("total_cases", totalCases);
        resp.put("total_transactions", deposits.size());
        resp.put("deposits", deposits);
        resp.put("suppliers", suppliersList);
        resp.put("payment_methods", new ArrayList<>(paymentMethodSet));
        return ResponseEntity.ok(resp);
    }

    /**
     * Supplier to Sales Officer (SO) Sales Logs for Superadmin:
     * Returns item-level Supplier -> SO stock sales with district, supplier ID/code/name,
     * SO ID/code/name, product, quantity, unit price, total amount, and date.
     */
    @GetMapping("/supplier-to-so-logs")
    public ResponseEntity<?> getSupplierToSoLogs() {
        List<Map<String, Object>> logs = new ArrayList<>();
        try {
            String sql =
                "SELECT " +
                "  b.id, " +
                "  b.updated_at AS budget_date, " +
                "  TO_CHAR(COALESCE(b.updated_at, CURRENT_TIMESTAMP), 'YYYY-MM') AS month_key, " +
                "  b.supplier_id, " +
                "  COALESCE(sp.supplier_code, 'SUP-' || b.supplier_id) AS supplier_code, " +
                "  COALESCE(sp.business_name, 'Supplier #' || b.supplier_id) AS supplier_name, " +
                "  so.id AS so_id, " +
                "  COALESCE(so.officer_code, 'SO-' || so.id) AS so_code, " +
                "  COALESCE(so.name, 'Sales Officer #' || so.id) AS so_name, " +
                "  COALESCE(so.assigned_area, '') AS so_area, " +
                "  COALESCE(so.monthly_target, 0) AS so_budget, " +
                "  COALESCE(so.district_id, sp.primary_district_id) AS district_id, " +
                "  COALESCE(d.name, so.city, 'Dhaka') AS district_name, " +
                "  COALESCE(b.allocated_budget, 0) AS allocated_budget, " +
                "  COALESCE(b.deducted_amount, 0) AS spent_amount, " +
                "  GREATEST(COALESCE(b.allocated_budget, 0) - COALESCE(b.deducted_amount, 0), 0) AS remaining_budget " +
                "FROM so_supplier_budgets b " +
                "JOIN sales_officers so ON b.sales_officer_id = so.id " +
                "LEFT JOIN supplier_profiles sp ON b.supplier_id = sp.id " +
                "LEFT JOIN districts d ON COALESCE(so.district_id, sp.primary_district_id) = d.id " +
                "ORDER BY b.updated_at DESC, so.name ASC, sp.business_name ASC";
            logs = jdbcTemplate.queryForList(sql);
            for (Map<String, Object> row : logs) {
                BigDecimal spent = row.get("spent_amount") != null ? new BigDecimal(row.get("spent_amount").toString()) : BigDecimal.ZERO;
                List<Map<String, Object>> details = new ArrayList<>();
                if (spent.compareTo(BigDecimal.ZERO) > 0 && row.get("supplier_id") != null && row.get("so_id") != null) {
                    Long supId = ((Number) row.get("supplier_id")).longValue();
                    Long soId = ((Number) row.get("so_id")).longValue();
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
                            details.add(d);
                        }
                    } catch (Exception ignored) {}
                }
                row.put("spent_details", details);
            }
        } catch (Exception ex) {
            System.err.println("[Supplier to SO Logs] Query error: " + ex.getMessage());
        }

        List<Map<String, Object>> suppliersList = new ArrayList<>();
        try {
            suppliersList = jdbcTemplate.queryForList(
                "SELECT id, COALESCE(supplier_code, 'SUP-' || id) AS supplier_code, business_name " +
                "FROM supplier_profiles ORDER BY business_name ASC"
            );
        } catch (Exception ignored) {}

        List<Map<String, Object>> soList = new ArrayList<>();
        try {
            soList = jdbcTemplate.queryForList(
                "SELECT so.id, COALESCE(so.officer_code, 'SO-' || so.id) AS officer_code, so.name, " +
                "so.supplier_id, so.district_id, COALESCE(d.name, so.city, '') AS district_name " +
                "FROM sales_officers so " +
                "LEFT JOIN districts d ON so.district_id = d.id " +
                "ORDER BY so.name ASC"
            );
        } catch (Exception ignored) {}

        List<Map<String, Object>> districtsList = new ArrayList<>();
        try {
            districtsList = jdbcTemplate.queryForList(
                "SELECT id AS district_id, name AS district_name FROM districts ORDER BY name ASC"
            );
        } catch (Exception ignored) {}

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("logs", logs);
        resp.put("suppliers", suppliersList);
        resp.put("sales_officers", soList);
        resp.put("districts", districtsList);
        return ResponseEntity.ok(resp);
    }
}
