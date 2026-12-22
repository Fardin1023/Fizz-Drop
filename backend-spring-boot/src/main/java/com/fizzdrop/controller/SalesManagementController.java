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

        // PSR Allocation / Route Replacement Requests from SOs under this ASM
        List<PsrAllocationRequest> psrRequests = psrAllocationRequestRepository.findByAsmIdOrderByCreatedAtDesc(asm.getId());
        if (psrRequests.isEmpty() && asm.getDistrictId() != null) {
            psrRequests = psrAllocationRequestRepository.findByDistrictIdOrderByCreatedAtDesc(asm.getDistrictId());
        }
        long pendingPsrRequestsCount = psrRequests.stream().filter(r -> "PENDING".equalsIgnoreCase(r.getStatus())).count();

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

        // Allocate this PSR to the SO and route
        psr.setSalesOfficerId(pReq.getSalesOfficerId());
        psr.setSubRoute(pReq.getSubRoute());
        psr.setAssignedArea(pReq.getAssignedArea() != null ? pReq.getAssignedArea() : psr.getAssignedArea());
        psr.setStatus("ACTIVE");
        psr.setNotes((psr.getNotes() != null ? psr.getNotes() + " | " : "") + "[Allocated to SO " + pReq.getSalesOfficerName() + " on route '" + pReq.getSubRoute() + "' by ASM on " + LocalDateTime.now() + "]");
        psrRepository.save(psr);

        // Update outlets on this sub-route to link to this allocated PSR
        try {
            jdbcTemplate.update("UPDATE outlets SET assigned_psr_id = ? WHERE sub_route = ?", psr.getId(), pReq.getSubRoute());
        } catch (Exception ignored) {}

        // Update the requisition record
        String asmNotes = req.containsKey("asm_notes") && req.get("asm_notes") != null
                ? req.get("asm_notes").toString().trim() : "Approved by Area Sales Manager";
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
                notif.setRecipientUserId(so.getUserId() != null ? so.getUserId() : so.getId());
                notif.setReferenceId(pReq.getId());
                notif.setReferenceCode(pReq.getRequestCode());
                notif.setType("PSR_REQUISITION_APPROVED");
                notif.setTitle("PSR Requisition Approved: " + pReq.getSubRoute());
                notif.setMessage("ASM approved your request and deployed PSR " + psr.getName() + " (" + psr.getPsrCode() + ") to route '" + pReq.getSubRoute() + "'. The route is now active!");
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
}
