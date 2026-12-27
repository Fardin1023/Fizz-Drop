package com.fizzdrop.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fizzdrop.entity.*;
import com.fizzdrop.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/sales-management")
@CrossOrigin(origins = "*")
public class SalesManagementController {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final JdbcTemplate jdbcTemplate;
    private final RegionalSalesManagerRepository rsmRepository;
    private final AreaSalesManagerRepository asmRepository;
    private final SalesManagerReportRepository reportRepository;
    private final DistrictRepository districtRepository;
    private final PreSalesOfficerRepository psrRepository;
    private final PsrAllocationRequestRepository psrAllocationRequestRepository;
    private final SalesOfficerRepository salesOfficerRepository;
    private final AppNotificationRepository notificationRepository;

    public SalesManagementController(
            JdbcTemplate jdbcTemplate,
            RegionalSalesManagerRepository rsmRepository,
            AreaSalesManagerRepository asmRepository,
            SalesManagerReportRepository reportRepository,
            DistrictRepository districtRepository,
            PreSalesOfficerRepository psrRepository,
            PsrAllocationRequestRepository psrAllocationRequestRepository,
            SalesOfficerRepository salesOfficerRepository,
            AppNotificationRepository notificationRepository) {
        this.jdbcTemplate = jdbcTemplate;
        this.rsmRepository = rsmRepository;
        this.asmRepository = asmRepository;
        this.reportRepository = reportRepository;
        this.districtRepository = districtRepository;
        this.psrRepository = psrRepository;
        this.psrAllocationRequestRepository = psrAllocationRequestRepository;
        this.salesOfficerRepository = salesOfficerRepository;
        this.notificationRepository = notificationRepository;
    }

    // 1. Get 6 Divisions Summary
    @GetMapping("/divisions")
    public ResponseEntity<Map<String, Object>> getDivisions() {
        List<Map<String, Object>> divisionStats = jdbcTemplate.queryForList(
                "SELECT d.division, COUNT(d.id) AS district_count, " +
                "rsm.id AS rsm_id, rsm.name AS rsm_name, rsm.code AS rsm_code, rsm.phone AS rsm_phone, rsm.email AS rsm_email " +
                "FROM districts d " +
                "LEFT JOIN regional_sales_managers rsm ON LOWER(d.division) = LOWER(rsm.division) " +
                "GROUP BY d.division, rsm.id, rsm.name, rsm.code, rsm.phone, rsm.email " +
                "ORDER BY district_count DESC"
        );

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("count", divisionStats.size());
        res.put("divisions", divisionStats);
        return ResponseEntity.ok(res);
    }

    // 2. Get All 6 Regional Sales Managers (RSM) with Aggregated Division Performance
    @GetMapping("/rsm/all")
    public ResponseEntity<Map<String, Object>> getAllRsms() {
        List<RegionalSalesManager> rsms = rsmRepository.findAll();
        List<Map<String, Object>> rsmList = new ArrayList<>();

        for (RegionalSalesManager rsm : rsms) {
            Map<String, Object> m = new HashMap<>();
            m.put("id", rsm.getId());
            m.put("code", rsm.getCode());
            m.put("name", rsm.getName());
            m.put("email", rsm.getEmail());
            m.put("phone", rsm.getPhone());
            m.put("division", rsm.getDivision());
            m.put("target_sales", rsm.getTargetSales());

            // Count districts / ASMs in this division
            Integer districtCount = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM districts WHERE LOWER(division) = LOWER(?)",
                    Integer.class, rsm.getDivision()
            );
            m.put("district_count", districtCount != null ? districtCount : 0);

            Integer asmCount = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM area_sales_managers WHERE rsm_id = ?",
                    Integer.class, rsm.getId()
            );
            m.put("asm_count", asmCount != null ? asmCount : 0);

            // Compute division sales, profit & loss from sales_officer_distributions & outlet_requisitions
            Map<String, Object> metrics = calculateDivisionMetrics(rsm.getDivision());
            m.putAll(metrics);

            BigDecimal target = rsm.getTargetSales() != null ? rsm.getTargetSales() : new BigDecimal("15000000.00");
            BigDecimal revenue = (BigDecimal) metrics.get("total_revenue");
            int achievement = target.compareTo(BigDecimal.ZERO) > 0 && revenue != null
                    ? revenue.multiply(new BigDecimal(100)).divide(target, 0, RoundingMode.HALF_UP).intValue()
                    : 0;
            m.put("achievement_percentage", Math.min(100, Math.max(0, achievement)));

            // Latest report received
            List<SalesManagerReport> reports = reportRepository.findByRsmIdOrderBySubmittedAtDesc(rsm.getId());
            m.put("reports_count", reports.size());
            m.put("latest_report_date", reports.isEmpty() ? null : reports.get(0).getSubmittedAt());

            rsmList.add(m);
        }

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("rsms", rsmList);
        return ResponseEntity.ok(res);
    }

    // 3. RSM Dashboard: Tracks all ASMs under him, division metrics, product demands & received reports
    @GetMapping("/rsm/{rsmId}/dashboard")
    public ResponseEntity<Map<String, Object>> getRsmDashboard(@PathVariable Long rsmId) {
        Optional<RegionalSalesManager> rsmOpt = rsmRepository.findById(rsmId);
        if (rsmOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        RegionalSalesManager rsm = rsmOpt.get();

        // 1. ASMs under this RSM
        List<AreaSalesManager> asms = asmRepository.findByRsmId(rsm.getId());
        List<Map<String, Object>> asmCards = new ArrayList<>();

        for (AreaSalesManager asm : asms) {
            Map<String, Object> card = new HashMap<>();
            card.put("id", asm.getId());
            card.put("code", asm.getCode());
            card.put("name", asm.getName());
            card.put("email", asm.getEmail());
            card.put("phone", asm.getPhone());
            card.put("district_id", asm.getDistrictId());
            card.put("district_name", asm.getDistrictName());
            card.put("division", asm.getDivision());
            card.put("target_sales", asm.getTargetSales());

            // District metrics
            Map<String, Object> dMetrics = calculateDistrictMetrics(asm.getDistrictId());
            card.putAll(dMetrics);

            BigDecimal dTarget = asm.getTargetSales() != null ? asm.getTargetSales() : new BigDecimal("2500000.00");
            BigDecimal dRev = (BigDecimal) dMetrics.get("total_revenue");
            int dAchievement = dTarget.compareTo(BigDecimal.ZERO) > 0 && dRev != null
                    ? dRev.multiply(new BigDecimal(100)).divide(dTarget, 0, RoundingMode.HALF_UP).intValue()
                    : 0;
            card.put("achievement_percentage", Math.min(100, Math.max(0, dAchievement)));

            // Sales Officers under this ASM and cases sold by each SO
            List<Map<String, Object>> asmSoList = new ArrayList<>();
            try {
                List<Map<String, Object>> soRows = jdbcTemplate.queryForList(
                        "SELECT id, officer_code, name, assigned_area FROM sales_officers " +
                        "WHERE asm_id = ? OR (asm_id IS NULL AND district_id = ?) ORDER BY officer_code ASC",
                        asm.getId(), asm.getDistrictId()
                );
                for (Map<String, Object> soRow : soRows) {
                    Long soId = ((Number) soRow.get("id")).longValue();
                    Integer reqSold = jdbcTemplate.queryForObject(
                            "SELECT COALESCE(SUM(quantity), 0) FROM outlet_requisitions WHERE sales_officer_id = ? AND requisition_code NOT LIKE 'SO-REQ-%' AND outlet_id IS NOT NULL",
                            Integer.class, soId
                    );
                    Integer psrSold = jdbcTemplate.queryForObject(
                            "SELECT COALESCE(SUM(quantity), 0) FROM psr_orders WHERE sales_officer_id = ? AND status != 'CANCELLED'",
                            Integer.class, soId
                    );
                    int casesSold = Math.max(reqSold != null ? reqSold : 0, psrSold != null ? psrSold : 0);
                    Map<String, Object> soSummary = new HashMap<>();
                    soSummary.put("id", soId);
                    soSummary.put("officer_code", soRow.get("officer_code"));
                    soSummary.put("name", soRow.get("name"));
                    soSummary.put("assigned_area", soRow.get("assigned_area"));
                    soSummary.put("cases_sold", casesSold);
                    asmSoList.add(soSummary);
                }
            } catch (Exception ignored) {}
            card.put("so_count", asmSoList.size());
            card.put("sales_officers", asmSoList);

            // Latest report for this ASM
            List<SalesManagerReport> asmReports = reportRepository.findByAsmIdOrderBySubmittedAtDesc(asm.getId());
            card.put("reports_count", asmReports.size());
            card.put("has_submitted_report", !asmReports.isEmpty());
            card.put("latest_report", asmReports.isEmpty() ? null : asmReports.get(0));

            asmCards.add(card);
        }

        // 2. Division Aggregated Metrics
        Map<String, Object> divisionMetrics = calculateDivisionMetrics(rsm.getDivision());

        // 3. Product Demands in this Division
        List<Map<String, Object>> productDemands = getProductDemandsForDivision(rsm.getDivision());

        // 4. Reports Feed
        List<SalesManagerReport> reports = reportRepository.findByRsmIdOrderBySubmittedAtDesc(rsm.getId());

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("rsm", rsm);
        res.put("summary", divisionMetrics);
        res.put("asms", asmCards);
        res.put("product_demands", productDemands);
        res.put("reports", reports);
        return ResponseEntity.ok(res);
    }

    // 4. Get All 64 Area Sales Managers (ASM)
    @GetMapping("/asm/all")
    public ResponseEntity<Map<String, Object>> getAllAsms() {
        List<Map<String, Object>> list = jdbcTemplate.queryForList(
                "SELECT asm.id, asm.code, asm.name, asm.email, asm.phone, asm.district_id, asm.district_name, asm.division, " +
                "asm.rsm_id, asm.target_sales, rsm.name AS rsm_name, rsm.code AS rsm_code " +
                "FROM area_sales_managers asm " +
                "JOIN regional_sales_managers rsm ON asm.rsm_id = rsm.id " +
                "ORDER BY asm.division, asm.district_name"
        );
        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("count", list.size());
        res.put("asms", list);
        return ResponseEntity.ok(res);
    }

    // 4b. Get All 64 Area Sales Managers (ASM) along with Sales Officers (SO) under each ASM
    @GetMapping("/asm/with-sos")
    public ResponseEntity<Map<String, Object>> getAllAsmsWithSos() {
        List<Map<String, Object>> asms = jdbcTemplate.queryForList(
                "SELECT asm.id, asm.code, asm.name, asm.email, asm.phone, asm.district_id, asm.district_name, asm.division, " +
                "asm.rsm_id, asm.target_sales, rsm.name AS rsm_name, rsm.code AS rsm_code " +
                "FROM area_sales_managers asm " +
                "JOIN regional_sales_managers rsm ON asm.rsm_id = rsm.id " +
                "ORDER BY asm.division, asm.district_name"
        );
        List<Map<String, Object>> allSos = jdbcTemplate.queryForList(
                "SELECT id, officer_code, name, email, phone, assigned_area, district_id, asm_id, monthly_target, status " +
                "FROM sales_officers ORDER BY officer_code ASC"
        );
        Map<Long, Integer> reqSoldBySo = new HashMap<>();
        Map<Long, Integer> psrSoldBySo = new HashMap<>();
        try {
            List<Map<String, Object>> reqRows = jdbcTemplate.queryForList(
                    "SELECT sales_officer_id, COALESCE(SUM(quantity), 0) AS qty " +
                    "FROM outlet_requisitions WHERE sales_officer_id IS NOT NULL AND requisition_code NOT LIKE 'SO-REQ-%' AND outlet_id IS NOT NULL GROUP BY sales_officer_id"
            );
            for (Map<String, Object> rr : reqRows) {
                reqSoldBySo.put(((Number) rr.get("sales_officer_id")).longValue(), ((Number) rr.get("qty")).intValue());
            }
        } catch (Exception ignored) {}
        try {
            List<Map<String, Object>> psrRows = jdbcTemplate.queryForList(
                    "SELECT sales_officer_id, COALESCE(SUM(quantity), 0) AS qty " +
                    "FROM psr_orders WHERE sales_officer_id IS NOT NULL AND UPPER(COALESCE(status, '')) != 'CANCELLED' GROUP BY sales_officer_id"
            );
            for (Map<String, Object> pr : psrRows) {
                psrSoldBySo.put(((Number) pr.get("sales_officer_id")).longValue(), ((Number) pr.get("qty")).intValue());
            }
        } catch (Exception ignored) {}

        for (Map<String, Object> asm : asms) {
            Long asmId = ((Number) asm.get("id")).longValue();
            Long distId = asm.get("district_id") != null ? ((Number) asm.get("district_id")).longValue() : null;
            List<Map<String, Object>> soList = new ArrayList<>();
            for (Map<String, Object> so : allSos) {
                Long soAsmId = so.get("asm_id") != null ? ((Number) so.get("asm_id")).longValue() : null;
                Long soDistId = so.get("district_id") != null ? ((Number) so.get("district_id")).longValue() : null;
                if ((soAsmId != null && soAsmId.equals(asmId)) || (soAsmId == null && distId != null && distId.equals(soDistId))) {
                    Long soId = ((Number) so.get("id")).longValue();
                    int casesSold = Math.max(reqSoldBySo.getOrDefault(soId, 0), psrSoldBySo.getOrDefault(soId, 0));
                    Map<String, Object> soMap = new LinkedHashMap<>(so);
                    soMap.put("cases_sold", casesSold);
                    soList.add(soMap);
                }
            }
            asm.put("so_count", soList.size());
            asm.put("sales_officers", soList);
        }

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("count", asms.size());
        res.put("asms", asms);
        return ResponseEntity.ok(res);
    }

    // 5. ASM Dashboard: Inspects district, cities, SOs of those cities, what SO does, profit/loss, and combined report
    @GetMapping("/asm/{asmId}/dashboard")
    public ResponseEntity<Map<String, Object>> getAsmDashboard(@PathVariable Long asmId) {
        Optional<AreaSalesManager> asmOpt = asmRepository.findById(asmId);
        if (asmOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        AreaSalesManager asm = asmOpt.get();
        RegionalSalesManager rsm = rsmRepository.findById(asm.getRsmId()).orElse(null);

        // District metrics
        Map<String, Object> summary = calculateDistrictMetrics(asm.getDistrictId());

        // Cities & territories in this district
        List<Map<String, Object>> cities = jdbcTemplate.queryForList(
                "SELECT DISTINCT city, COUNT(DISTINCT outlet_id) AS outlets_count " +
                "FROM outlets WHERE district_id = ? AND city IS NOT NULL AND TRIM(city) != '' " +
                "GROUP BY city",
                asm.getDistrictId()
        );
        if (cities.isEmpty()) {
            cities = jdbcTemplate.queryForList(
                    "SELECT DISTINCT city, COUNT(DISTINCT id) AS outlets_count " +
                    "FROM sales_officers WHERE district_id = ? AND city IS NOT NULL AND TRIM(city) != '' " +
                    "GROUP BY city",
                    asm.getDistrictId()
            );
        }
        if (cities.isEmpty()) {
            Map<String, Object> fallbackCity = new HashMap<>();
            fallbackCity.put("city", asm.getDistrictName() + " Sadar");
            fallbackCity.put("outlets_count", 0);
            cities = List.of(fallbackCity);
        }

        // Sales Officers of this district and their specific areas / PSRs
        List<Map<String, Object>> soRows = jdbcTemplate.queryForList(
                "SELECT so.id, so.officer_code, so.name, so.email, so.phone, so.city, so.assigned_area, so.status, so.monthly_target, " +
                "so.district_id, " +
                "COUNT(DISTINCT psr.id) AS psr_count " +
                "FROM sales_officers so " +
                "LEFT JOIN pre_sales_officers psr ON psr.sales_officer_id = so.id " +
                "WHERE so.asm_id = ? OR (so.asm_id IS NULL AND so.district_id = ?) " +
                "GROUP BY so.id, so.officer_code, so.name, so.email, so.phone, so.city, so.assigned_area, so.status, so.monthly_target, so.district_id",
                asm.getId(), asm.getDistrictId()
        );

        List<Map<String, Object>> salesOfficers = new ArrayList<>();
        for (Map<String, Object> so : soRows) {
            Long soId = ((Number) so.get("id")).longValue();
            Long soDistrictId = so.get("district_id") != null ? ((Number) so.get("district_id")).longValue() : asm.getDistrictId();
            String soArea = so.get("assigned_area") != null ? so.get("assigned_area").toString().trim().toLowerCase() : "";

            // Compute exact outlet_count from this SO's PSR sub-routes, assigned_psr_id, sales_officer_id, or assigned_area
            int exactOutletCount = 0;
            try {
                List<Map<String, Object>> soPsrs = jdbcTemplate.queryForList(
                        "SELECT id, sub_route FROM pre_sales_officers WHERE sales_officer_id = ?",
                        soId
                );
                Set<Long> psrIds = new HashSet<>();
                Set<String> psrSubRoutes = new HashSet<>();
                for (Map<String, Object> p : soPsrs) {
                    if (p.get("id") != null) psrIds.add(((Number) p.get("id")).longValue());
                    if (p.get("sub_route") != null) {
                        for (String part : p.get("sub_route").toString().split(",")) {
                            String trimmed = part.trim().toLowerCase();
                            if (!trimmed.isEmpty() && !"general territory route".equals(trimmed)) {
                                psrSubRoutes.add(trimmed);
                            }
                        }
                    }
                }
                List<Map<String, Object>> distOutlets = jdbcTemplate.queryForList(
                        "SELECT outlet_id, area, sub_route, assigned_psr_id FROM outlets WHERE district_id = ?",
                        soDistrictId
                );
                Set<Long> matchedOutlets = new HashSet<>();
                for (Map<String, Object> o : distOutlets) {
                    Long oId = o.get("outlet_id") != null ? ((Number) o.get("outlet_id")).longValue() : null;
                    if (oId == null) continue;
                    Long oPsrId = o.get("assigned_psr_id") != null ? ((Number) o.get("assigned_psr_id")).longValue() : null;
                    String oSub = o.get("sub_route") != null ? o.get("sub_route").toString().trim().toLowerCase() : "";
                    String oArea = o.get("area") != null ? o.get("area").toString().trim().toLowerCase() : "";

                    boolean match = (oPsrId != null && psrIds.contains(oPsrId))
                            || (!oSub.isEmpty() && psrSubRoutes.contains(oSub))
                            || (!soArea.isEmpty() && oArea.equals(soArea));
                    if (match) matchedOutlets.add(oId);
                }
                exactOutletCount = matchedOutlets.size();
            } catch (Exception ignored) {}

            Map<String, Object> soMap = new HashMap<>(so);
            soMap.put("outlet_count", exactOutletCount);

            // Calculate SO Sales, Revenue, Profit & Loss
            Map<String, Object> soPerformance = calculateSoPerformance(soId);
            soMap.putAll(soPerformance);

            salesOfficers.add(soMap);
        }

        // SO Live Activity Stream: Strictly restricted to this ASM's SOs, their suppliers, rates & outlets
        List<Map<String, Object>> soActivities = getSoActivitiesForAsm(asm);

        // Product Demands in this District
        List<Map<String, Object>> productDemands = getProductDemandsForDistrict(asm.getDistrictId());

        // Previous reports submitted by this ASM to RSM
        List<SalesManagerReport> reports = reportRepository.findByAsmIdOrderBySubmittedAtDesc(asm.getId());
        List<Map<String, Object>> soSupplierSales = getSoSupplierSalesForAsm(asm);

        // Fetch all PSRs under this ASM's SOs (plus unassigned pool PSRs)
        List<Long> asmSoIds = salesOfficers.stream()
                .map(m -> ((Number) m.get("id")).longValue())
                .collect(Collectors.toList());
        Set<Long> asmSoSet = new HashSet<>(asmSoIds);

        // PSR Allocation / Route Replacement Requests from SOs under this ASM (by asm_id, SO membership, or district_id)
        Map<Long, PsrAllocationRequest> mergedReqMap = new LinkedHashMap<>();
        for (PsrAllocationRequest r : psrAllocationRequestRepository.findByAsmIdOrderByCreatedAtDesc(asm.getId())) {
            mergedReqMap.put(r.getId(), r);
        }
        if (asm.getDistrictId() != null) {
            for (PsrAllocationRequest r : psrAllocationRequestRepository.findByDistrictIdOrderByCreatedAtDesc(asm.getDistrictId())) {
                if (r.getAsmId() == null || r.getAsmId().equals(asm.getId()) || (r.getSalesOfficerId() != null && asmSoSet.contains(r.getSalesOfficerId()))) {
                    mergedReqMap.putIfAbsent(r.getId(), r);
                }
            }
        }
        for (Long soIdItem : asmSoIds) {
            for (PsrAllocationRequest r : psrAllocationRequestRepository.findBySalesOfficerIdOrderByCreatedAtDesc(soIdItem)) {
                mergedReqMap.putIfAbsent(r.getId(), r);
            }
        }
        List<PsrAllocationRequest> rawPsrRequests = new ArrayList<>(mergedReqMap.values());
        rawPsrRequests.sort((a, b) -> {
            if (a.getCreatedAt() == null && b.getCreatedAt() == null) return 0;
            if (a.getCreatedAt() == null) return 1;
            if (b.getCreatedAt() == null) return -1;
            return b.getCreatedAt().compareTo(a.getCreatedAt());
        });
        long pendingPsrRequestsCount = rawPsrRequests.stream().filter(r -> "PENDING".equalsIgnoreCase(r.getStatus())).count();

        List<Map<String, Object>> districtPsrs = new ArrayList<>();
        try {
            districtPsrs = jdbcTemplate.queryForList(
                    "SELECT p.id, p.psr_code, p.name, p.phone, p.email, p.status, p.sub_route, p.assigned_area, " +
                    "p.sales_officer_id, so.name AS sales_officer_name, so.officer_code AS sales_officer_code " +
                    "FROM pre_sales_officers p " +
                    "LEFT JOIN sales_officers so ON p.sales_officer_id = so.id " +
                    "ORDER BY CASE WHEN p.sales_officer_id IS NULL OR p.sales_officer_id = 0 THEN 0 ELSE 1 END, p.id DESC"
            );
            districtPsrs = districtPsrs.stream()
                    .filter(p -> {
                        Long pSoId = p.get("sales_officer_id") != null ? ((Number) p.get("sales_officer_id")).longValue() : null;
                        return pSoId == null || pSoId == 0L || asmSoSet.contains(pSoId);
                    })
                    .collect(Collectors.toList());
        } catch (Exception ignored) {}

        // Enrich each PSR allocation request with live PSR counts on that SO's sub-route
        List<Map<String, Object>> psrRequests = new ArrayList<>();
        for (PsrAllocationRequest r : rawPsrRequests) {
            Map<String, Object> reqMap = new HashMap<>();
            reqMap.put("id", r.getId());
            reqMap.put("request_code", r.getRequestCode());
            reqMap.put("sales_officer_id", r.getSalesOfficerId());
            reqMap.put("sales_officer_name", r.getSalesOfficerName());
            reqMap.put("sales_officer_code", r.getSalesOfficerCode());
            reqMap.put("district_id", r.getDistrictId());
            reqMap.put("district_name", r.getDistrictName());
            reqMap.put("city", r.getCity());
            reqMap.put("assigned_area", r.getAssignedArea());
            reqMap.put("sub_route", r.getSubRoute());
            reqMap.put("vacated_psr_id", r.getVacatedPsrId());
            reqMap.put("vacated_psr_name", r.getVacatedPsrName());
            reqMap.put("asm_id", r.getAsmId());
            reqMap.put("asm_name", r.getAsmName());
            reqMap.put("urgency", r.getUrgency());
            reqMap.put("so_notes", r.getSoNotes());
            reqMap.put("status", r.getStatus());
            reqMap.put("allocated_psr_id", r.getAllocatedPsrId());
            reqMap.put("allocated_psr_name", r.getAllocatedPsrName());
            reqMap.put("asm_notes", r.getAsmNotes());
            reqMap.put("created_at", r.getCreatedAt() != null ? r.getCreatedAt().toString() : null);
            reqMap.put("updated_at", r.getUpdatedAt() != null ? r.getUpdatedAt().toString() : null);
            String targetSubRoute = r.getSubRoute() != null ? r.getSubRoute().trim().toLowerCase() : "";
            Long targetSoId = r.getSalesOfficerId();
            int subrouteActiveCount = 0;
            int subrouteTotalCount = 0;
            int soActiveCount = 0;
            for (Map<String, Object> p : districtPsrs) {
                Long pSoId = p.get("sales_officer_id") != null ? ((Number) p.get("sales_officer_id")).longValue() : null;
                String pSub = p.get("sub_route") != null ? p.get("sub_route").toString().trim().toLowerCase() : "";
                boolean isActive = "ACTIVE".equalsIgnoreCase(String.valueOf(p.get("status")));
                if (targetSoId != null && pSoId != null && targetSoId.equals(pSoId) && isActive) {
                    soActiveCount++;
                }
                if (!targetSubRoute.isEmpty() && pSub.equals(targetSubRoute)) {
                    subrouteTotalCount++;
                    if (isActive) subrouteActiveCount++;
                }
            }
            reqMap.put("subroute_active_psr_count", subrouteActiveCount);
            reqMap.put("subroute_total_psr_count", subrouteTotalCount);
            reqMap.put("so_active_psr_count", soActiveCount);
            psrRequests.add(reqMap);
        }

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("asm", asm);
        res.put("rsm", rsm);
        res.put("summary", summary);
        res.put("cities", cities);
        res.put("sales_officers", salesOfficers);
        res.put("so_activities", soActivities);
        res.put("product_demands", productDemands);
        res.put("so_supplier_sales", soSupplierSales);
        res.put("reports", reports);
        res.put("psr_requests", psrRequests);
        res.put("district_psrs", districtPsrs);
        res.put("pending_psr_requests_count", pendingPsrRequestsCount);
        return ResponseEntity.ok(res);
    }

    // 6. Submit Combined Report from ASM to RSM
    @PostMapping("/asm/{asmId}/submit-report")
    public ResponseEntity<Map<String, Object>> submitAsmReport(
            @PathVariable Long asmId,
            @RequestBody(required = false) Map<String, Object> payload) {

        Optional<AreaSalesManager> asmOpt = asmRepository.findById(asmId);
        if (asmOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        AreaSalesManager asm = asmOpt.get();

        String notes = payload != null && payload.containsKey("notes") && payload.get("notes") != null
                ? payload.get("notes").toString().trim() : "Routine consolidated district performance report.";
        String period = payload != null && payload.containsKey("period") && payload.get("period") != null
                ? payload.get("period").toString().trim() : LocalDateTime.now().format(DateTimeFormatter.ofPattern("MMMM yyyy"));

        // Compile live metrics
        Map<String, Object> dMetrics = calculateDistrictMetrics(asm.getDistrictId());
        List<Map<String, Object>> productDemands = getProductDemandsForDistrict(asm.getDistrictId());
        List<Map<String, Object>> soActivities = getSoActivitiesForAsm(asm);
        List<Map<String, Object>> soSupplierSales = getSoSupplierSalesForAsm(asm);

        SalesManagerReport report = new SalesManagerReport();
        report.setReportType("ASM_TO_RSM");
        report.setAsmId(asm.getId());
        report.setRsmId(asm.getRsmId());
        report.setDistrictId(asm.getDistrictId());
        report.setDistrictName(asm.getDistrictName());
        report.setDivision(asm.getDivision());
        report.setReportingPeriod(period);
        report.setTotalSalesCases((Integer) dMetrics.getOrDefault("total_sales_cases", 0));
        report.setTotalRevenue((BigDecimal) dMetrics.getOrDefault("total_revenue", BigDecimal.ZERO));
        report.setOverallProfit((BigDecimal) dMetrics.getOrDefault("overall_profit", BigDecimal.ZERO));
        report.setOverallLoss((BigDecimal) dMetrics.getOrDefault("overall_loss", BigDecimal.ZERO));
        report.setSoCount((Integer) dMetrics.getOrDefault("total_sos", 0));
        report.setActiveOrdersCount((Integer) dMetrics.getOrDefault("active_orders_count", 0));
        report.setNotes(notes);
        report.setStatus("SUBMITTED");
        report.setSubmittedAt(LocalDateTime.now());

        try {
            report.setProductDemandsJson(objectMapper.writeValueAsString(productDemands));
            report.setSoActivitiesJson(objectMapper.writeValueAsString(soActivities));
            report.setSoSupplierSalesJson(objectMapper.writeValueAsString(soSupplierSales));
        } catch (Exception ignored) {}

        SalesManagerReport saved = reportRepository.save(report);

        // Send In-App notification to RSM
        try {
            jdbcTemplate.update(
                    "INSERT INTO app_notifications (recipient_type, recipient_id, title, message, notification_type, action_link, created_at, is_read) " +
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    "RSM", asm.getRsmId(),
                    "New District Report from " + asm.getDistrictName(),
                    "ASM " + asm.getName() + " submitted consolidated report: " + saved.getTotalSalesCases() + " cases sold, ৳" + saved.getTotalRevenue() + " revenue, ৳" + saved.getOverallProfit() + " profit.",
                    "ASM_REPORT",
                    "/rsm?tab=reports&reportId=" + saved.getId(),
                    LocalDateTime.now(),
                    false
            );
        } catch (Exception ignored) {}

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("message", "Combined district report successfully transmitted to RSM (" + asm.getDivision() + ").");
        res.put("report", saved);
        return ResponseEntity.ok(res);
    }

    /**
     * Get PSR allocation requests under this ASM
     */
    @GetMapping("/asm/{asmId}/psr-requests")
    public ResponseEntity<?> getAsmPsrRequests(
            @PathVariable Long asmId,
            @RequestParam(required = false) String status) {
        Optional<AreaSalesManager> asmOpt = asmRepository.findById(asmId);
        if (asmOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "ASM not found: " + asmId));
        }
        AreaSalesManager asm = asmOpt.get();

        List<PsrAllocationRequest> list = psrAllocationRequestRepository.findByAsmIdOrderByCreatedAtDesc(asmId);
        if (list.isEmpty() && asm.getDistrictId() != null) {
            list = psrAllocationRequestRepository.findByDistrictIdOrderByCreatedAtDesc(asm.getDistrictId());
        }

        if (status != null && !status.equalsIgnoreCase("ALL")) {
            list = list.stream()
                    .filter(r -> r.getStatus().equalsIgnoreCase(status))
                    .collect(Collectors.toList());
        }

        long pendingCount = list.stream().filter(r -> "PENDING".equalsIgnoreCase(r.getStatus())).count();

        return ResponseEntity.ok(Map.of(
                "asm_id", asm.getId(),
                "asm_name", asm.getName(),
                "district_name", asm.getDistrictName(),
                "requests", list,
                "pending_count", pendingCount
        ));
    }

    /**
     * Get available / pool PSRs that can be allocated by this ASM
     */
    @GetMapping("/asm/{asmId}/available-psrs")
    public ResponseEntity<?> getAvailablePsrsForAsm(@PathVariable Long asmId) {
        Optional<AreaSalesManager> asmOpt = asmRepository.findById(asmId);
        if (asmOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "ASM not found: " + asmId));
        }
        AreaSalesManager asm = asmOpt.get();

        List<PreSalesOfficer> allPsrs = psrRepository.findAll();
        allPsrs.sort((a, b) -> {
            boolean aFree = a.getSalesOfficerId() == null || a.getSalesOfficerId() == 0L;
            boolean bFree = b.getSalesOfficerId() == null || b.getSalesOfficerId() == 0L;
            if (aFree != bFree) return aFree ? -1 : 1;
            return Long.compare(b.getId() != null ? b.getId() : 0L, a.getId() != null ? a.getId() : 0L);
        });
        List<Map<String, Object>> result = new ArrayList<>();
        for (PreSalesOfficer p : allPsrs) {
            result.add(Map.of(
                    "id", p.getId(),
                    "psr_code", p.getPsrCode() != null ? p.getPsrCode() : "",
                    "name", p.getName() != null ? p.getName() : "",
                    "phone", p.getPhone() != null ? p.getPhone() : "",
                    "email", p.getEmail() != null ? p.getEmail() : "",
                    "status", p.getStatus() != null ? p.getStatus() : "ACTIVE",
                    "sub_route", p.getSubRoute() != null ? p.getSubRoute() : "Unassigned",
                    "assigned_area", p.getAssignedArea() != null ? p.getAssignedArea() : "",
                    "sales_officer_id", p.getSalesOfficerId() != null ? p.getSalesOfficerId() : 0L
            ));
        }
        return ResponseEntity.ok(result);
    }

    /**
     * ASM approves the PSR allocation request and assigns a PSR to the SO's vacant route
     */
    @PostMapping("/asm/psr-requests/{requestId}/approve")
    @Transactional
    public ResponseEntity<?> approvePsrRequest(
            @PathVariable Long requestId,
            @RequestBody Map<String, Object> req) {
        Optional<PsrAllocationRequest> reqOpt = psrAllocationRequestRepository.findById(requestId);
        if (reqOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Request not found: " + requestId));
        }
        PsrAllocationRequest pReq = reqOpt.get();

        if (!"PENDING".equalsIgnoreCase(pReq.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("error", "This request is already " + pReq.getStatus()));
        }

        Long psrId = null;
        PreSalesOfficer psr = null;

        if (req.containsKey("psr_id") && req.get("psr_id") != null && !req.get("psr_id").toString().isEmpty()) {
            psrId = Long.parseLong(req.get("psr_id").toString());
            psr = psrRepository.findById(psrId).orElse(null);
        }

        // If ASM is provisioning a brand new PSR directly
        if (psr == null && req.containsKey("new_psr_name") && req.get("new_psr_name") != null) {
            String newName = req.get("new_psr_name").toString().trim();
            String newPhone = req.containsKey("new_psr_phone") && req.get("new_psr_phone") != null
                    ? req.get("new_psr_phone").toString().trim() : "+880 19" + (int)(10000000 + Math.random() * 90000000);
            String newEmail = req.containsKey("new_psr_email") && req.get("new_psr_email") != null
                    ? req.get("new_psr_email").toString().trim() : "psr." + newName.toLowerCase().replaceAll("[^a-z]", "") + "@fizzdrop.com";
            String newCode = "PSR-" + (int)(4100 + Math.random() * 900);

            psr = new PreSalesOfficer();
            psr.setName(newName);
            psr.setPsrCode(newCode);
            psr.setPhone(newPhone);
            psr.setEmail(newEmail);
            psr.setAssignedArea(pReq.getAssignedArea() != null ? pReq.getAssignedArea() : "Assigned Territory");
            psr.setStatus("ACTIVE");
            psr.setCreatedAt(LocalDateTime.now());
            psr.setUpdatedAt(LocalDateTime.now());
            psr = psrRepository.save(psr);
        }

        if (psr == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Please select an existing PSR or provide details for a new PSR to assign."));
        }

        // HIERARCHY CHAIN LOCK: Verify that this PSR is not already fixed to another SO
        if (psr.getSalesOfficerId() != null && !psr.getSalesOfficerId().equals(pReq.getSalesOfficerId())) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Hierarchy Lock: PSR " + psr.getName() + " (" + psr.getPsrCode() + ") is already fixed under another Sales Officer and cannot be allocated to this route."
            ));
        }

        // Resolve target sub-route (use ASM's selected sub_route if provided, else the requested sub_route)
        String allocatedSubRoute = (req.containsKey("sub_route") && req.get("sub_route") != null && !req.get("sub_route").toString().trim().isEmpty())
                ? req.get("sub_route").toString().trim()
                : pReq.getSubRoute();

        // Allocate this PSR to the SO and route
        psr.setSalesOfficerId(pReq.getSalesOfficerId());
        psr.setSubRoute(allocatedSubRoute);
        psr.setAssignedArea(pReq.getAssignedArea() != null ? pReq.getAssignedArea() : psr.getAssignedArea());
        psr.setStatus("ACTIVE");
        psr.setNotes((psr.getNotes() != null ? psr.getNotes() + " | " : "") + "[Allocated to SO " + pReq.getSalesOfficerName() + " on route '" + allocatedSubRoute + "' by ASM on " + LocalDateTime.now() + "]");
        psrRepository.save(psr);

        // Update outlets on this sub-route to link to this allocated PSR
        try {
            jdbcTemplate.update("UPDATE outlets SET assigned_psr_id = ? WHERE sub_route = ?", psr.getId(), allocatedSubRoute);
        } catch (Exception ignored) {}

        // Update the requisition record
        String asmNotes = req.containsKey("asm_notes") && req.get("asm_notes") != null
                ? req.get("asm_notes").toString().trim() : "Approved by Area Sales Manager";
        pReq.setSubRoute(allocatedSubRoute);
        pReq.setStatus("APPROVED");
        pReq.setAllocatedPsrId(psr.getId());
        pReq.setAllocatedPsrName(psr.getName() + " (" + psr.getPsrCode() + ")");
        pReq.setAsmNotes(asmNotes);
        pReq.setUpdatedAt(LocalDateTime.now());
        psrAllocationRequestRepository.save(pReq);

        // Send AppNotification to Sales Officer
        try {
            SalesOfficer so = salesOfficerRepository.findById(pReq.getSalesOfficerId()).orElse(null);
            if (so != null) {
                AppNotification notif = new AppNotification();
                notif.setRecipientRole("SALES_OFFICER");
                notif.setRecipientUserId(so.getUserId() != null ? so.getUserId() : 100L + so.getId());
                notif.setReferenceId(pReq.getId());
                notif.setReferenceCode(pReq.getRequestCode());
                notif.setType("PSR_REQUISITION_APPROVED");
                notif.setTitle("PSR Requisition Accepted: " + pReq.getSubRoute());
                notif.setMessage("ASM accepted your request and allocated PSR " + psr.getName() + " (" + psr.getPsrCode() + ") to sub-route '" + pReq.getSubRoute() + "'.");
                notif.setIsRead(false);
                notif.setCreatedAt(LocalDateTime.now());
                notificationRepository.save(notif);
            }
        } catch (Exception ignored) {}

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Request approved! PSR " + psr.getName() + " successfully allocated to route '" + pReq.getSubRoute() + "' under Sales Officer " + pReq.getSalesOfficerName() + ".",
                "request", pReq,
                "allocated_psr", psr
        ));
    }

    /**
     * ASM rejects the PSR allocation request
     */
    @PostMapping("/asm/psr-requests/{requestId}/reject")
    @Transactional
    public ResponseEntity<?> rejectPsrRequest(
            @PathVariable Long requestId,
            @RequestBody Map<String, Object> req) {
        Optional<PsrAllocationRequest> reqOpt = psrAllocationRequestRepository.findById(requestId);
        if (reqOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Request not found: " + requestId));
        }
        PsrAllocationRequest pReq = reqOpt.get();

        if (!"PENDING".equalsIgnoreCase(pReq.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("error", "This request is already " + pReq.getStatus()));
        }

        String reason = req.containsKey("reason") && req.get("reason") != null
                ? req.get("reason").toString().trim() : "Rejected by Area Sales Manager";

        pReq.setStatus("REJECTED");
        pReq.setAsmNotes(reason);
        pReq.setUpdatedAt(LocalDateTime.now());
        psrAllocationRequestRepository.save(pReq);

        // Send AppNotification to Sales Officer
        try {
            SalesOfficer so = salesOfficerRepository.findById(pReq.getSalesOfficerId()).orElse(null);
            if (so != null) {
                AppNotification notif = new AppNotification();
                notif.setRecipientRole("SALES_OFFICER");
                notif.setRecipientUserId(so.getUserId() != null ? so.getUserId() : so.getId());
                notif.setReferenceId(pReq.getId());
                notif.setReferenceCode(pReq.getRequestCode());
                notif.setType("PSR_REQUISITION_REJECTED");
                notif.setTitle("PSR Requisition Rejected: " + pReq.getSubRoute());
                notif.setMessage("ASM rejected your request for route '" + pReq.getSubRoute() + "'. Reason: " + reason);
                notif.setIsRead(false);
                notif.setCreatedAt(LocalDateTime.now());
                notificationRepository.save(notif);
            }
        } catch (Exception ignored) {}

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Request " + pReq.getRequestCode() + " rejected.",
                "request", pReq
        ));
    }

    // =========================================================================
    // HELPER METHODS: Financial Calculations, Product Demands & SO Activities
    // =========================================================================

    private Map<String, Object> calculateDistrictMetrics(Long districtId) {
        Map<String, Object> m = new HashMap<>();

        // 1. Sales from SO distributions in this district
        Integer distCases = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(sod.quantity), 0) " +
                "FROM sales_officer_distributions sod " +
                "JOIN sales_officers so ON sod.sales_officer_id = so.id " +
                "WHERE so.district_id = ?",
                Integer.class, districtId
        );

        // 2. Sales from PSR orders in this district
        Integer psrCases = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(po.quantity), 0) " +
                "FROM psr_orders po " +
                "JOIN sales_officers so ON po.sales_officer_id = so.id " +
                "WHERE so.district_id = ? AND po.status != 'CANCELLED'",
                Integer.class, districtId
        );

        // 3. Outlet requisitions in this district
        Integer reqCases = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(oreq.quantity), 0) FROM outlet_requisitions oreq " +
                "LEFT JOIN sales_officers so ON oreq.sales_officer_id = so.id " +
                "LEFT JOIN outlets o ON oreq.outlet_id = o.outlet_id " +
                "WHERE (so.district_id = ? OR o.district_id = ?) AND oreq.status IN ('DISPATCHED', 'FULFILLED', 'DELIVERED')",
                Integer.class, districtId, districtId
        );

        int totalCases = Math.max(distCases != null ? distCases : 0, Math.max(psrCases != null ? psrCases : 0, reqCases != null ? reqCases : 0));

        // Total Revenue (Wholesale price to outlets)
        BigDecimal distRev = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(sod.total_revenue), 0.00) " +
                "FROM sales_officer_distributions sod " +
                "JOIN sales_officers so ON sod.sales_officer_id = so.id " +
                "WHERE so.district_id = ?",
                BigDecimal.class, districtId
        );

        BigDecimal psrRev = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(po.total_amount), 0.00) " +
                "FROM psr_orders po " +
                "JOIN sales_officers so ON po.sales_officer_id = so.id " +
                "WHERE so.district_id = ? AND po.status != 'CANCELLED'",
                BigDecimal.class, districtId
        );

        BigDecimal totalRevenue = (distRev != null && distRev.compareTo(BigDecimal.ZERO) > 0) ? distRev
                : (psrRev != null ? psrRev : BigDecimal.ZERO);

        // Profit: Wholesale margin earned (e.g. from distributions or 12% wholesale margin)
        BigDecimal distProfit = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(sod.profit_earned), 0.00) " +
                "FROM sales_officer_distributions sod " +
                "JOIN sales_officers so ON sod.sales_officer_id = so.id " +
                "WHERE so.district_id = ?",
                BigDecimal.class, districtId
        );

        BigDecimal overallProfit = (distProfit != null && distProfit.compareTo(BigDecimal.ZERO) > 0)
                ? distProfit : totalRevenue.multiply(new BigDecimal("0.12")).setScale(2, RoundingMode.HALF_UP);

        // Loss: Returns, damages, refunds in this district
        BigDecimal refundLoss = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(prr.refund_amount), 0.00) " +
                "FROM psr_refund_requests prr " +
                "JOIN sales_officers so ON prr.sales_officer_id = so.id " +
                "WHERE so.district_id = ? AND prr.status IN ('APPROVED', 'SETTLED')",
                BigDecimal.class, districtId
        );
        BigDecimal returnLoss = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(refund_amount), 0.00) " +
                "FROM stock_return_requests " +
                "WHERE district_id = ? AND status IN ('APPROVED', 'SETTLED', 'COMPLETED')",
                BigDecimal.class, districtId
        );
        BigDecimal overallLoss = (refundLoss != null ? refundLoss : BigDecimal.ZERO)
                .add(returnLoss != null ? returnLoss : BigDecimal.ZERO);

        // Counts
        Integer soCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM sales_officers WHERE district_id = ?",
                Integer.class, districtId
        );
        Integer outletsCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM outlets WHERE district_id = ?",
                Integer.class, districtId
        );
        Integer activeOrders = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM psr_orders po " +
                "JOIN sales_officers so ON po.sales_officer_id = so.id " +
                "WHERE so.district_id = ? AND po.status IN ('PENDING', 'APPROVED', 'DISPATCHED')",
                Integer.class, districtId
        );

        // Total product demand cases requested (including pending & dispatched)
        Integer totalDemands = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(oreq.quantity), 0) FROM outlet_requisitions oreq " +
                "LEFT JOIN sales_officers so ON oreq.sales_officer_id = so.id " +
                "LEFT JOIN outlets o ON oreq.outlet_id = o.outlet_id " +
                "WHERE (so.district_id = ? OR o.district_id = ?)",
                Integer.class, districtId, districtId
        );
        if (totalDemands == null || totalDemands == 0) {
            totalDemands = totalCases;
        }

        m.put("total_sales_cases", totalCases);
        m.put("total_revenue", totalRevenue);
        m.put("overall_profit", overallProfit);
        m.put("overall_loss", overallLoss);
        m.put("total_sos", soCount != null ? soCount : 0);
        m.put("total_outlets", outletsCount != null ? outletsCount : 0);
        m.put("active_orders_count", activeOrders != null ? activeOrders : 0);
        m.put("total_product_demands_cases", totalDemands);
        return m;
    }

    private Map<String, Object> calculateDivisionMetrics(String division) {
        Map<String, Object> m = new HashMap<>();

        // Aggregate across all districts in this division
        Integer totalCases = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(sod.quantity), 0) " +
                "FROM sales_officer_distributions sod " +
                "JOIN sales_officers so ON sod.sales_officer_id = so.id " +
                "JOIN districts d ON so.district_id = d.id " +
                "WHERE LOWER(d.division) = LOWER(?)",
                Integer.class, division
        );

        Integer psrCases = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(po.quantity), 0) " +
                "FROM psr_orders po " +
                "JOIN sales_officers so ON po.sales_officer_id = so.id " +
                "JOIN districts d ON so.district_id = d.id " +
                "WHERE LOWER(d.division) = LOWER(?) AND po.status != 'CANCELLED'",
                Integer.class, division
        );

        Integer reqCases = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(oreq.quantity), 0) " +
                "FROM outlet_requisitions oreq " +
                "LEFT JOIN sales_officers so ON oreq.sales_officer_id = so.id " +
                "LEFT JOIN outlets o ON oreq.outlet_id = o.outlet_id " +
                "JOIN districts d ON (so.district_id = d.id OR o.district_id = d.id) " +
                "WHERE LOWER(d.division) = LOWER(?) AND oreq.status IN ('DISPATCHED', 'FULFILLED', 'DELIVERED')",
                Integer.class, division
        );

        int cases = Math.max(totalCases != null ? totalCases : 0, Math.max(psrCases != null ? psrCases : 0, reqCases != null ? reqCases : 0));

        BigDecimal totalRev = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(po.total_amount), 0.00) " +
                "FROM psr_orders po " +
                "JOIN sales_officers so ON po.sales_officer_id = so.id " +
                "JOIN districts d ON so.district_id = d.id " +
                "WHERE LOWER(d.division) = LOWER(?) AND po.status != 'CANCELLED'",
                BigDecimal.class, division
        );

        BigDecimal sodRev = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(sod.total_revenue), 0.00) " +
                "FROM sales_officer_distributions sod " +
                "JOIN sales_officers so ON sod.sales_officer_id = so.id " +
                "JOIN districts d ON so.district_id = d.id " +
                "WHERE LOWER(d.division) = LOWER(?)",
                BigDecimal.class, division
        );

        BigDecimal revenue = (sodRev != null && sodRev.compareTo(BigDecimal.ZERO) > 0) ? sodRev
                : (totalRev != null ? totalRev : BigDecimal.ZERO);

        BigDecimal sodProfit = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(sod.profit_earned), 0.00) " +
                "FROM sales_officer_distributions sod " +
                "JOIN sales_officers so ON sod.sales_officer_id = so.id " +
                "JOIN districts d ON so.district_id = d.id " +
                "WHERE LOWER(d.division) = LOWER(?)",
                BigDecimal.class, division
        );

        BigDecimal profit = (sodProfit != null && sodProfit.compareTo(BigDecimal.ZERO) > 0)
                ? sodProfit : revenue.multiply(new BigDecimal("0.12")).setScale(2, RoundingMode.HALF_UP);

        BigDecimal refundLoss = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(prr.refund_amount), 0.00) " +
                "FROM psr_refund_requests prr " +
                "JOIN sales_officers so ON prr.sales_officer_id = so.id " +
                "JOIN districts d ON so.district_id = d.id " +
                "WHERE LOWER(d.division) = LOWER(?) AND prr.status IN ('APPROVED', 'SETTLED')",
                BigDecimal.class, division
        );
        BigDecimal loss = refundLoss != null ? refundLoss : BigDecimal.ZERO;

        Integer soCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM sales_officers so " +
                "JOIN districts d ON so.district_id = d.id " +
                "WHERE LOWER(d.division) = LOWER(?)",
                Integer.class, division
        );

        Integer outletCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM outlets o " +
                "JOIN districts d ON o.district_id = d.id " +
                "WHERE LOWER(d.division) = LOWER(?)",
                Integer.class, division
        );

        Integer totalDemands = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(oreq.quantity), 0) " +
                "FROM outlet_requisitions oreq " +
                "LEFT JOIN sales_officers so ON oreq.sales_officer_id = so.id " +
                "LEFT JOIN outlets o ON oreq.outlet_id = o.outlet_id " +
                "JOIN districts d ON (so.district_id = d.id OR o.district_id = d.id) " +
                "WHERE LOWER(d.division) = LOWER(?)",
                Integer.class, division
        );
        if (totalDemands == null || totalDemands == 0) totalDemands = cases;

        m.put("total_sales_cases", cases);
        m.put("total_revenue", revenue);
        m.put("overall_profit", profit);
        m.put("overall_loss", loss);
        m.put("total_sos", soCount != null ? soCount : 0);
        m.put("total_outlets", outletCount != null ? outletCount : 0);
        m.put("total_product_demands_cases", totalDemands);
        return m;
    }

    private Map<String, Object> calculateSoPerformance(Long soId) {
        Map<String, Object> m = new HashMap<>();

        Integer purchasedCases = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(quantity), 0) FROM outlet_requisitions WHERE sales_officer_id = ? AND (requisition_code LIKE 'SO-REQ-%' OR outlet_id IS NULL)",
                Integer.class, soId
        );
        Integer outletChanneledCases = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(quantity), 0) FROM outlet_requisitions WHERE sales_officer_id = ? AND requisition_code NOT LIKE 'SO-REQ-%' AND outlet_id IS NOT NULL",
                Integer.class, soId
        );

        Integer psrCases = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(quantity), 0) FROM psr_orders WHERE sales_officer_id = ? AND status != 'CANCELLED'",
                Integer.class, soId
        );
        BigDecimal psrRevenue = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(total_amount), 0.00) FROM psr_orders WHERE sales_officer_id = ? AND status != 'CANCELLED'",
                BigDecimal.class, soId
        );

        BigDecimal sodRevenue = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(total_revenue), 0.00) FROM sales_officer_distributions WHERE sales_officer_id = ?",
                BigDecimal.class, soId
        );
        BigDecimal sodProfit = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(profit_earned), 0.00) FROM sales_officer_distributions WHERE sales_officer_id = ?",
                BigDecimal.class, soId
        );

        BigDecimal revenue = (sodRevenue != null && sodRevenue.compareTo(BigDecimal.ZERO) > 0) ? sodRevenue
                : (psrRevenue != null ? psrRevenue : BigDecimal.ZERO);
        BigDecimal profit = (sodProfit != null && sodProfit.compareTo(BigDecimal.ZERO) > 0)
                ? sodProfit : revenue.multiply(new BigDecimal("0.12")).setScale(2, RoundingMode.HALF_UP);

        BigDecimal refunds = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(refund_amount), 0.00) FROM psr_refund_requests WHERE sales_officer_id = ? AND status IN ('APPROVED', 'SETTLED')",
                BigDecimal.class, soId
        );

        m.put("total_purchased_cases", purchasedCases != null ? purchasedCases : 0);
        m.put("outlet_channeled_cases", outletChanneledCases != null ? outletChanneledCases : 0);
        m.put("sales_cases", psrCases != null ? psrCases : 0);
        m.put("sales_revenue", revenue);
        m.put("profit_earned", profit);
        m.put("loss_amount", refunds != null ? refunds : BigDecimal.ZERO);

        List<Map<String, Object>> stockBreakdown = new ArrayList<>();
        try {
            stockBreakdown = jdbcTemplate.queryForList(
                    "SELECT r.product_id, " +
                    "COALESCE(CONCAT(p.brand, CONCAT(' ', p.flavor_variant)), CONCAT('Product #', r.product_id)) AS product_name, " +
                    "p.brand, p.flavor_variant, p.size_volume, p.category, " +
                    "COALESCE(SUM(CASE WHEN r.requisition_code LIKE 'SO-REQ-%' OR r.outlet_id IS NULL THEN r.quantity ELSE 0 END), 0) AS stock_req_cases, " +
                    "COALESCE(SUM(CASE WHEN r.requisition_code NOT LIKE 'SO-REQ-%' AND r.outlet_id IS NOT NULL THEN r.quantity ELSE 0 END), 0) AS outlet_channeled_cases, " +
                    "COALESCE(SUM(r.quantity), 0) AS total_cases, " +
                    "ROUND(COALESCE(SUM(COALESCE(NULLIF(r.total_amount, 0), r.quantity * COALESCE(NULLIF(r.unit_price, 0), COALESCE(p.outlet_price, COALESCE(p.base_price, 0))))), 0) / NULLIF(SUM(r.quantity), 0), 2) AS unit_price, " +
                    "COALESCE(SUM(COALESCE(NULLIF(r.total_amount, 0), r.quantity * COALESCE(NULLIF(r.unit_price, 0), COALESCE(p.outlet_price, COALESCE(p.base_price, 0))))), 0) AS total_price " +
                    "FROM outlet_requisitions r " +
                    "LEFT JOIN products p ON r.product_id = p.product_id " +
                    "WHERE r.sales_officer_id = ? " +
                    "GROUP BY r.product_id, p.brand, p.flavor_variant, p.size_volume, p.category, p.outlet_price, p.base_price " +
                    "ORDER BY total_cases DESC, r.product_id ASC",
                    soId
            );
        } catch (Exception ignored) {}
        m.put("stock_breakdown", stockBreakdown);
        return m;
    }

    private List<Map<String, Object>> getSoSupplierSalesForAsm(AreaSalesManager asm) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT so.id, so.officer_code, so.name, so.city, so.assigned_area, so.supplier_id, " +
                "sp.business_name AS supplier_name " +
                "FROM sales_officers so " +
                "LEFT JOIN supplier_profiles sp ON so.supplier_id = sp.id " +
                "WHERE so.asm_id = ? OR (so.asm_id IS NULL AND so.district_id = ?) " +
                "ORDER BY sp.business_name ASC, so.name ASC",
                asm.getId(), asm.getDistrictId()
        );

        String fallbackDistrictSupplier = null;
        try {
            List<Map<String, Object>> distSuppliers = jdbcTemplate.queryForList(
                    "SELECT id, business_name FROM supplier_profiles WHERE primary_district_id = ? ORDER BY id ASC",
                    asm.getDistrictId()
            );
            if (!distSuppliers.isEmpty() && distSuppliers.get(0).get("business_name") != null) {
                fallbackDistrictSupplier = distSuppliers.get(0).get("business_name").toString();
            }
        } catch (Exception ignored) {}

        List<Map<String, Object>> result = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            Long soId = ((Number) row.get("id")).longValue();
            Map<String, Object> perf = calculateSoPerformance(soId);
            String supplierName = row.get("supplier_name") != null ? row.get("supplier_name").toString() : null;
            if ((supplierName == null || supplierName.trim().isEmpty()) && fallbackDistrictSupplier != null) {
                supplierName = fallbackDistrictSupplier;
            }
            if (supplierName == null || supplierName.trim().isEmpty()) {
                supplierName = "Unassigned Supplier";
            }

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("so_id", soId);
            item.put("so_name", row.get("name"));
            item.put("officer_code", row.get("officer_code"));
            item.put("city", row.get("city"));
            item.put("assigned_area", row.get("assigned_area"));
            item.put("supplier_id", row.get("supplier_id"));
            item.put("supplier_name", supplierName);
            item.put("cases_sold", perf.getOrDefault("sales_cases", 0));
            item.put("worth_amount", perf.getOrDefault("sales_revenue", BigDecimal.ZERO));
            result.add(item);
        }
        return result;
    }

    private List<Map<String, Object>> getSoActivitiesForAsm(AreaSalesManager asm) {
        List<Map<String, Object>> activities = new ArrayList<>();
        Long asmId = asm.getId();
        Long districtId = asm.getDistrictId();

        // 1. Stock Requests & Dispatches from SO (strictly restricted to this ASM)
        List<Map<String, Object>> reqs = jdbcTemplate.queryForList(
                "SELECT 'SO_REQUISITION' AS activity_type, r.id, r.requisition_code AS code, r.quantity, r.status, " +
                "r.created_date AS activity_time, (CASE WHEN r.requisition_code LIKE 'SO-REQ-%' OR r.outlet_id IS NULL THEN true ELSE false END) AS is_so_purchase, " +
                "CONCAT(p.brand, ' ', p.flavor_variant) AS product_name, p.brand, p.category, p.size_volume, " +
                "COALESCE(NULLIF(r.unit_price, 0), COALESCE(p.outlet_price, COALESCE(p.base_price, 0))) AS unit_rate, " +
                "COALESCE(NULLIF(r.total_amount, 0), r.quantity * COALESCE(NULLIF(r.unit_price, 0), COALESCE(p.outlet_price, COALESCE(p.base_price, 0)))) AS total_amount, " +
                "so.id AS so_id, so.name AS so_name, so.officer_code AS so_code, so.assigned_area, so.city, " +
                "so.supplier_id, COALESCE(sp.business_name, 'Assigned Supplier') AS supplier_name, " +
                "r.outlet_id, COALESCE(o.outlet_name, 'Direct / SO Stock') AS outlet_name, o.branch_name AS outlet_branch " +
                "FROM outlet_requisitions r " +
                "JOIN sales_officers so ON r.sales_officer_id = so.id " +
                "LEFT JOIN supplier_profiles sp ON so.supplier_id = sp.id " +
                "LEFT JOIN outlets o ON r.outlet_id = o.outlet_id " +
                "LEFT JOIN products p ON r.product_id = p.product_id " +
                "WHERE (so.asm_id = ? OR (so.asm_id IS NULL AND so.district_id = ?)) " +
                "ORDER BY r.created_date DESC",
                asmId, districtId
        );
        activities.addAll(reqs);

        // 2. Field Orders booked by PSR under SO (strictly restricted to this ASM)
        List<Map<String, Object>> psrOrders = jdbcTemplate.queryForList(
                "SELECT 'OUTLET_FIELD_ORDER' AS activity_type, po.id, po.order_code AS code, po.quantity, po.status, " +
                "po.created_at AS activity_time, false AS is_so_purchase, " +
                "CONCAT(p.brand, ' ', p.flavor_variant) AS product_name, p.brand, p.category, p.size_volume, " +
                "COALESCE(NULLIF(po.unit_price, 0), COALESCE(p.outlet_price, COALESCE(p.base_price, 0))) AS unit_rate, " +
                "COALESCE(NULLIF(po.total_amount, 0), po.quantity * COALESCE(NULLIF(po.unit_price, 0), COALESCE(p.outlet_price, COALESCE(p.base_price, 0)))) AS total_amount, " +
                "so.id AS so_id, so.name AS so_name, so.officer_code AS so_code, so.assigned_area, so.city, " +
                "so.supplier_id, COALESCE(sp.business_name, 'Assigned Supplier') AS supplier_name, " +
                "po.outlet_id, COALESCE(o.outlet_name, 'Outlet') AS outlet_name, o.branch_name AS outlet_branch " +
                "FROM psr_orders po " +
                "JOIN sales_officers so ON po.sales_officer_id = so.id " +
                "LEFT JOIN supplier_profiles sp ON so.supplier_id = sp.id " +
                "LEFT JOIN outlets o ON po.outlet_id = o.outlet_id " +
                "LEFT JOIN products p ON po.product_id = p.product_id " +
                "WHERE (so.asm_id = ? OR (so.asm_id IS NULL AND so.district_id = ?)) " +
                "ORDER BY po.created_at DESC",
                asmId, districtId
        );
        activities.addAll(psrOrders);

        // Sort by activity_time desc
        activities.sort((a, b) -> {
            Object t1 = a.get("activity_time");
            Object t2 = b.get("activity_time");
            if (t1 == null || t2 == null) return 0;
            return t2.toString().compareTo(t1.toString());
        });

        if (activities.size() > 50) {
            return activities.subList(0, 50);
        }
        return activities;
    }

    private List<Map<String, Object>> getProductDemandsForDistrict(Long districtId) {
        return jdbcTemplate.queryForList(
                "SELECT p.product_id, CONCAT(p.brand, ' ', p.flavor_variant) AS product_name, p.brand, p.category, p.sku, " +
                "COALESCE(SUM(req.quantity), 0) AS total_cases_demanded, " +
                "COALESCE(SUM(req.quantity * p.outlet_price), 0.00) AS total_demand_value " +
                "FROM products p " +
                "LEFT JOIN ( " +
                "  SELECT oreq.product_id, oreq.quantity FROM outlet_requisitions oreq " +
                "  LEFT JOIN sales_officers so ON oreq.sales_officer_id = so.id " +
                "  LEFT JOIN outlets o ON oreq.outlet_id = o.outlet_id " +
                "  WHERE so.district_id = ? OR o.district_id = ? " +
                ") req ON p.product_id = req.product_id " +
                "GROUP BY p.product_id, p.brand, p.flavor_variant, p.category, p.sku, p.outlet_price " +
                "ORDER BY total_cases_demanded DESC, p.brand ASC",
                districtId, districtId
        );
    }

    private List<Map<String, Object>> getProductDemandsForDivision(String division) {
        return jdbcTemplate.queryForList(
                "SELECT p.product_id, CONCAT(p.brand, ' ', p.flavor_variant) AS product_name, p.brand, p.category, p.sku, " +
                "COALESCE(SUM(req.quantity), 0) AS total_cases_demanded, " +
                "COALESCE(SUM(req.quantity * p.outlet_price), 0.00) AS total_demand_value " +
                "FROM products p " +
                "LEFT JOIN ( " +
                "  SELECT oreq.product_id, oreq.quantity FROM outlet_requisitions oreq " +
                "  LEFT JOIN sales_officers so ON oreq.sales_officer_id = so.id " +
                "  LEFT JOIN outlets o ON oreq.outlet_id = o.outlet_id " +
                "  JOIN districts d ON (so.district_id = d.id OR o.district_id = d.id) " +
                "  WHERE LOWER(d.division) = LOWER(?) " +
                ") req ON p.product_id = req.product_id " +
                "GROUP BY p.product_id, p.brand, p.flavor_variant, p.category, p.sku, p.outlet_price " +
                "ORDER BY total_cases_demanded DESC, p.brand ASC",
                division
        );
    }

    private void ensureRecruitmentTable() {
        jdbcTemplate.execute(
                "CREATE TABLE IF NOT EXISTS psr_recruitment_requests (" +
                "id NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, " +
                "request_code VARCHAR2(60) NOT NULL UNIQUE, " +
                "asm_id NUMBER(19) NOT NULL, " +
                "asm_code VARCHAR2(60), " +
                "asm_name VARCHAR2(150), " +
                "district_id NUMBER(19), " +
                "district_name VARCHAR2(120), " +
                "division VARCHAR2(120), " +
                "requested_count NUMBER(10) DEFAULT 1 NOT NULL, " +
                "target_area VARCHAR2(200), " +
                "notes VARCHAR2(1000), " +
                "status VARCHAR2(30) DEFAULT 'PENDING' NOT NULL, " +
                "assigned_psr_id NUMBER(19), " +
                "assigned_psr_code VARCHAR2(60), " +
                "assigned_psr_name VARCHAR2(150), " +
                "created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL, " +
                "fulfilled_at TIMESTAMP)"
        );
    }

    @PostMapping("/asm/{asmId}/recruitment-requests")
    @Transactional
    public ResponseEntity<Map<String, Object>> createPsrRecruitmentRequest(
            @PathVariable Long asmId,
            @RequestBody Map<String, Object> body) {
        ensureRecruitmentTable();
        List<Map<String, Object>> asmRows = jdbcTemplate.queryForList(
                "SELECT a.id, a.asm_code, a.full_name, a.district_id, d.name AS district_name, d.division " +
                "FROM area_sales_managers a LEFT JOIN districts d ON a.district_id = d.id WHERE a.id = ?",
                asmId
        );
        if (asmRows.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "ASM not found"));
        }
        Map<String, Object> asm = asmRows.get(0);
        int requestedCount = 1;
        if (body.get("requestedCount") != null) {
            try {
                requestedCount = Math.max(1, Integer.parseInt(String.valueOf(body.get("requestedCount"))));
            } catch (NumberFormatException ignored) {}
        }
        String targetArea = body.get("targetArea") != null ? String.valueOf(body.get("targetArea")).trim() : "";
        String notes = body.get("notes") != null ? String.valueOf(body.get("notes")).trim() : "";
        String requestCode = "PSR-REQ-" + System.currentTimeMillis() % 1000000;

        jdbcTemplate.update(
                "INSERT INTO psr_recruitment_requests (request_code, asm_id, asm_code, asm_name, district_id, district_name, division, requested_count, target_area, notes, status) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')",
                requestCode,
                asmId,
                asm.get("asm_code"),
                asm.get("full_name"),
                asm.get("district_id"),
                asm.get("district_name"),
                asm.get("division"),
                requestedCount,
                targetArea.isEmpty() ? null : targetArea,
                notes.isEmpty() ? null : notes
        );

        List<Map<String, Object>> created = jdbcTemplate.queryForList(
                "SELECT * FROM psr_recruitment_requests WHERE request_code = ?",
                requestCode
        );
        return ResponseEntity.ok(created.isEmpty() ? Map.of("requestCode", requestCode, "status", "PENDING") : created.get(0));
    }

    @GetMapping("/asm/{asmId}/recruitment-requests")
    public List<Map<String, Object>> getAsmRecruitmentRequests(@PathVariable Long asmId) {
        ensureRecruitmentTable();
        return jdbcTemplate.queryForList(
                "SELECT r.*, p.name AS live_psr_name, p.psr_code AS live_psr_code, p.phone AS live_psr_phone, p.sub_route AS live_psr_route, p.sales_officer_id AS live_psr_so_id " +
                "FROM psr_recruitment_requests r " +
                "LEFT JOIN pre_sales_officers p ON r.assigned_psr_id = p.id " +
                "WHERE r.asm_id = ? ORDER BY r.created_at DESC, r.id DESC",
                asmId
        );
    }

    @GetMapping("/psr-recruitment/requests")
    public List<Map<String, Object>> getAllPsrRecruitmentRequests() {
        ensureRecruitmentTable();
        return jdbcTemplate.queryForList(
                "SELECT r.*, p.name AS live_psr_name, p.psr_code AS live_psr_code, p.phone AS live_psr_phone, p.sub_route AS live_psr_route " +
                "FROM psr_recruitment_requests r " +
                "LEFT JOIN pre_sales_officers p ON r.assigned_psr_id = p.id " +
                "ORDER BY CASE WHEN r.status = 'PENDING' THEN 0 ELSE 1 END, r.created_at DESC, r.id DESC"
        );
    }

    @PostMapping("/psr-recruitment/requests/{requestId}/fulfill")
    @Transactional
    public ResponseEntity<Map<String, Object>> fulfillPsrRecruitmentRequest(
            @PathVariable Long requestId,
            @RequestBody Map<String, Object> body) {
        ensureRecruitmentTable();
        Long psrId = body.get("psrId") != null ? Long.parseLong(String.valueOf(body.get("psrId"))) : null;
        String psrCode = body.get("psrCode") != null ? String.valueOf(body.get("psrCode")) : null;
        String psrName = body.get("psrName") != null ? String.valueOf(body.get("psrName")) : null;

        int updated = jdbcTemplate.update(
                "UPDATE psr_recruitment_requests SET status = 'FULFILLED', assigned_psr_id = ?, assigned_psr_code = ?, assigned_psr_name = ?, fulfilled_at = CURRENT_TIMESTAMP WHERE id = ?",
                psrId, psrCode, psrName, requestId
        );
        if (updated == 0) {
            return ResponseEntity.badRequest().body(Map.of("error", "Recruitment request not found"));
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT * FROM psr_recruitment_requests WHERE id = ?",
                requestId
        );
        return ResponseEntity.ok(rows.isEmpty() ? Map.of("status", "FULFILLED") : rows.get(0));
    }

    @PostMapping("/asm/psrs/{psrId}/toggle-status")
    @Transactional
    public ResponseEntity<?> togglePsrStatusByAsm(
            @PathVariable Long psrId,
            @RequestBody(required = false) Map<String, Object> body) {
        Optional<PreSalesOfficer> psrOpt = psrRepository.findById(psrId);
        if (psrOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "PSR not found: " + psrId));
        }
        PreSalesOfficer psr = psrOpt.get();
        String nextStatus = (body != null && body.get("status") != null)
                ? String.valueOf(body.get("status")).trim().toUpperCase()
                : ("ACTIVE".equalsIgnoreCase(psr.getStatus()) ? "INACTIVE" : "ACTIVE");
        if (!"ACTIVE".equals(nextStatus) && !"INACTIVE".equals(nextStatus)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid status. Must be ACTIVE or INACTIVE."));
        }
        psr.setStatus(nextStatus);
        psr.setUpdatedAt(LocalDateTime.now());
        psrRepository.save(psr);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "PSR " + psr.getName() + " (" + psr.getPsrCode() + ") is now " + nextStatus + ".",
                "id", psr.getId(),
                "status", psr.getStatus()
        ));
    }

    @PostMapping("/asm/psrs/{psrId}/reallocate")
    @Transactional
    public ResponseEntity<?> reallocatePsrByAsm(
            @PathVariable Long psrId,
            @RequestBody Map<String, Object> body) {
        Optional<PreSalesOfficer> psrOpt = psrRepository.findById(psrId);
        if (psrOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "PSR not found: " + psrId));
        }
        if (body.get("sales_officer_id") == null || String.valueOf(body.get("sales_officer_id")).isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Please select a target Sales Officer."));
        }
        Long targetSoId = Long.parseLong(String.valueOf(body.get("sales_officer_id")));
        List<Map<String, Object>> soRows = jdbcTemplate.queryForList(
                "SELECT id, name, officer_code, assigned_area FROM sales_officers WHERE id = ?",
                targetSoId
        );
        if (soRows.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Sales Officer not found: " + targetSoId));
        }
        Map<String, Object> targetSo = soRows.get(0);
        String targetSubRoute = body.get("sub_route") != null ? String.valueOf(body.get("sub_route")).trim() : "";
        if (targetSubRoute.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Please enter a sub-route for reallocation."));
        }
        String targetArea = (body.get("assigned_area") != null && !String.valueOf(body.get("assigned_area")).trim().isEmpty())
                ? String.valueOf(body.get("assigned_area")).trim()
                : (targetSo.get("assigned_area") != null ? String.valueOf(targetSo.get("assigned_area")) : "Assigned Territory");

        PreSalesOfficer psr = psrOpt.get();
        psr.setSalesOfficerId(targetSoId);
        psr.setSubRoute(targetSubRoute);
        psr.setAssignedArea(targetArea);
        psr.setStatus("ACTIVE");
        psr.setUpdatedAt(LocalDateTime.now());
        psr.setNotes((psr.getNotes() != null ? psr.getNotes() + " | " : "")
                + "[Reallocated by ASM to SO " + targetSo.get("name") + " (" + targetSo.get("officer_code") + ") on sub-route '" + targetSubRoute + "' at " + LocalDateTime.now() + "]");
        psrRepository.save(psr);

        try {
            jdbcTemplate.update("UPDATE outlets SET assigned_psr_id = ? WHERE LOWER(TRIM(sub_route)) = LOWER(TRIM(?))", psr.getId(), targetSubRoute);
        } catch (Exception ignored) {}

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "PSR " + psr.getName() + " (" + psr.getPsrCode() + ") reallocated to " + targetSo.get("name") + " on sub-route '" + targetSubRoute + "'."
        ));
    }
}
