package com.fizzdrop.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class IncrementalIdService {

    private final JdbcTemplate jdbcTemplate;

    public IncrementalIdService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * Get next incremental Supplier ID: Supplier-3001, Supplier-3002, ...
     */
    public synchronized String getNextSupplierCode() {
        try {
            List<String> codes = jdbcTemplate.queryForList(
                    "SELECT supplier_code FROM supplier_profiles WHERE supplier_code IS NOT NULL",
                    String.class
            );
            int max = 3000;
            for (String code : codes) {
                if (code != null && code.startsWith("Supplier-")) {
                    try {
                        int num = Integer.parseInt(code.substring("Supplier-".length()).trim());
                        if (num > max) max = num;
                    } catch (Exception ignored) {}
                }
            }
            return "Supplier-" + (max + 1);
        } catch (Exception e) {
            return "Supplier-3001";
        }
    }

    /**
     * Get next incremental Sales Officer ID: SO-2001, SO-2002, ...
     */
    public synchronized String getNextSoCode() {
        try {
            List<String> codes = jdbcTemplate.queryForList(
                    "SELECT officer_code FROM sales_officers WHERE officer_code IS NOT NULL",
                    String.class
            );
            int max = 2000;
            for (String code : codes) {
                if (code != null && code.startsWith("SO-")) {
                    try {
                        int num = Integer.parseInt(code.substring("SO-".length()).trim());
                        if (num > max) max = num;
                    } catch (Exception ignored) {}
                }
            }
            return "SO-" + (max + 1);
        } catch (Exception e) {
            return "SO-2001";
        }
    }

    /**
     * Get next incremental Pre-Sales Officer ID: PSR-4001, PSR-4002, ...
     */
    public synchronized String getNextPsrCode() {
        try {
            List<String> codes = jdbcTemplate.queryForList(
                    "SELECT psr_code FROM pre_sales_officers WHERE psr_code IS NOT NULL",
                    String.class
            );
            int max = 4000;
            for (String code : codes) {
                if (code != null && code.startsWith("PSR-")) {
                    try {
                        int num = Integer.parseInt(code.substring("PSR-".length()).trim());
                        if (num > max) max = num;
                    } catch (Exception ignored) {}
                }
            }
            return "PSR-" + (max + 1);
        } catch (Exception e) {
            return "PSR-4001";
        }
    }

    /**
     * Get next incremental Area Sales Manager ID: ASM-1001, ASM-1002, ...
     */
    public synchronized String getNextAsmCode() {
        try {
            List<String> codes = jdbcTemplate.queryForList(
                    "SELECT code FROM area_sales_managers WHERE code IS NOT NULL",
                    String.class
            );
            int max = 1000;
            for (String code : codes) {
                if (code != null && code.startsWith("ASM-")) {
                    try {
                        int num = Integer.parseInt(code.substring("ASM-".length()).trim());
                        if (num > max) max = num;
                    } catch (Exception ignored) {}
                }
            }
            return "ASM-" + (max + 1);
        } catch (Exception e) {
            return "ASM-1001";
        }
    }

    /**
     * Purge all previous Supplier, SO, and PSR details from the database
     * without reseeding any dummy/seed records, so user can perform fresh input.
     * ASM and RSM seed data across 64 districts remain intact with ASM-1001..
     */
    @Transactional
    public void purgeSupplierSoPsr() {
        // Ensure ASM codes are ASM-1001, ASM-1002, ...
        try {
            jdbcTemplate.execute("UPDATE area_sales_managers SET code = 'ASM-' || TO_CHAR(1000 + id)");
        } catch (Exception ignored) {}

        // 1. Remove all product, cash, order, dispatch and requisition transactions
        try { jdbcTemplate.execute("DELETE FROM stock_requisition_items"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM stock_requisitions"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM stock_return_items"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM stock_return_requests"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM psr_orders"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM psr_refund_requests"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM psr_visit_logs"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM psr_allocation_requests"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM sales_officer_distributions"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM sales_officer_inventory"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM outlet_sales"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM outlet_requisitions"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM outlet_disclosed_offers"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM free_stock_transactions"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM sales_manager_reports"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM supplier_transactions"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM supplier_stock_transactions"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM supplier_delivery_dispatches"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM supplier_delivery_teams"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM shop_inventory"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM app_notifications"); } catch (Exception ignored) {}

        // Reset inventory buffer stocks and free stock allocations
        try {
            jdbcTemplate.execute("UPDATE free_stocks SET allocated_units = 0, remaining_units = total_units");
        } catch (Exception ignored) {}
        try {
            jdbcTemplate.execute("UPDATE district_inventory SET current_stock = 0, reserved_stock = 0, buffer_stock = 0, transit_stock = 0");
        } catch (Exception ignored) {}

        // 2. Delete all PSRs, SOs, Suppliers
        try { jdbcTemplate.execute("DELETE FROM pre_sales_officers"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM sales_officers"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM supplier_profiles"); } catch (Exception ignored) {}

        // 3. Delete non-admin users for old suppliers, SOs, PSRs, delivery teams (role_id 3, 6, 7, 8)
        try {
            jdbcTemplate.execute("DELETE FROM users WHERE role_id IN (3, 6, 7, 8) AND email != 'superadmin@fizzdrop.com'");
        } catch (Exception ignored) {}
    }

    /**
     * Clean previous Supplier, SO, PSR details and reseed clean records with incremental IDs:
     * - ASM: ASM-1001..
     * - SO: SO-2001..
     * - Supplier: Supplier-3001..
     * - PSR: PSR-4001..
     * ASM and RSM seed data are kept intact.
     */
    @Transactional
    public void reseedCleanEntities() {
        // Ensure ASM codes are ASM-1001, ASM-1002, ...
        try {
            jdbcTemplate.execute("UPDATE area_sales_managers SET code = 'ASM-' || TO_CHAR(1000 + id)");
        } catch (Exception ignored) {}

        // Remove previous dependent transactions and logs
        try { jdbcTemplate.execute("DELETE FROM psr_orders"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM psr_refund_requests"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM psr_visit_logs"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM sales_officer_distributions"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM sales_officer_inventory"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM supplier_delivery_dispatches"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM supplier_delivery_teams"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM supplier_transactions"); } catch (Exception ignored) {}

        // Delete previous PSRs, SOs, Suppliers
        try { jdbcTemplate.execute("DELETE FROM pre_sales_officers"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM sales_officers"); } catch (Exception ignored) {}
        try { jdbcTemplate.execute("DELETE FROM supplier_profiles"); } catch (Exception ignored) {}

        // Delete non-admin/non-customer users for old suppliers, SOs, PSRs
        try {
            jdbcTemplate.execute("DELETE FROM users WHERE role_id IN (3, 6, 7) AND email != 'superadmin@fizzdrop.com'");
        } catch (Exception ignored) {}

        // Seed Users for new Suppliers and SOs
        // 1. Supplier 1: Padma Beverage
        long sup1UserId = 21L;
        try {
            jdbcTemplate.update(
                "INSERT INTO users (user_id, role_id, email, password_hash, created_date, updated_date) VALUES (?, ?, ?, ?, ?, ?)",
                sup1UserId, 3L, "dhaka.supplier1@fizzdrop.com", "Password123!", LocalDateTime.now(), LocalDateTime.now()
            );
        } catch (Exception e) {
            try {
                jdbcTemplate.update("UPDATE users SET email = ?, password_hash = ? WHERE user_id = ?", "dhaka.supplier1@fizzdrop.com", "Password123!", sup1UserId);
            } catch (Exception ignored) {}
        }

        // 2. Supplier 2: Meghna Coastal
        long sup2UserId = 22L;
        try {
            jdbcTemplate.update(
                "INSERT INTO users (user_id, role_id, email, password_hash, created_date, updated_date) VALUES (?, ?, ?, ?, ?, ?)",
                sup2UserId, 3L, "cumilla.supplier1@fizzdrop.com", "Password123!", LocalDateTime.now(), LocalDateTime.now()
            );
        } catch (Exception e) {
            try {
                jdbcTemplate.update("UPDATE users SET email = ?, password_hash = ? WHERE user_id = ?", "cumilla.supplier1@fizzdrop.com", "Password123!", sup2UserId);
            } catch (Exception ignored) {}
        }

        // 3. SO Users
        long so1UserId = 23L;
        try {
            jdbcTemplate.update(
                "INSERT INTO users (user_id, role_id, email, password_hash, created_date, updated_date) VALUES (?, ?, ?, ?, ?, ?)",
                so1UserId, 6L, "alam@fizzdrop.com", "Officer123!", LocalDateTime.now(), LocalDateTime.now()
            );
        } catch (Exception ignored) {}

        long so2UserId = 24L;
        try {
            jdbcTemplate.update(
                "INSERT INTO users (user_id, role_id, email, password_hash, created_date, updated_date) VALUES (?, ?, ?, ?, ?, ?)",
                so2UserId, 6L, "tariqul@fizzdrop.com", "Officer123!", LocalDateTime.now(), LocalDateTime.now()
            );
        } catch (Exception ignored) {}

        long so3UserId = 25L;
        try {
            jdbcTemplate.update(
                "INSERT INTO users (user_id, role_id, email, password_hash, created_date, updated_date) VALUES (?, ?, ?, ?, ?, ?)",
                so3UserId, 6L, "tanvir@fizzdrop.com", "Officer123!", LocalDateTime.now(), LocalDateTime.now()
            );
        } catch (Exception ignored) {}

        long so4UserId = 26L;
        try {
            jdbcTemplate.update(
                "INSERT INTO users (user_id, role_id, email, password_hash, created_date, updated_date) VALUES (?, ?, ?, ?, ?, ?)",
                so4UserId, 6L, "kamrul@fizzdrop.com", "Officer123!", LocalDateTime.now(), LocalDateTime.now()
            );
        } catch (Exception ignored) {}

        // Seed Suppliers with Supplier-3001, Supplier-3002
        long sup1Id = 1L;
        long sup2Id = 2L;

        try {
            jdbcTemplate.update(
                "INSERT INTO supplier_profiles (id, supplier_code, user_id, business_name, trade_license_number, primary_district_id, depot_address, phone_number, is_verified, division_name, covered_district_ids, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                sup1Id, "Supplier-3001", sup1UserId, "Padma Beverage & Cold Supply Ltd.", "TRD-369688", 1L,
                "Plot 14/B, Road 04, Tejgaon Industrial Area, Dhaka-1208", "+880 1711-894231", true, "Dhaka", "1,2,3", LocalDateTime.now(), LocalDateTime.now()
            );
        } catch (Exception e) {
            jdbcTemplate.update(
                "INSERT INTO supplier_profiles (supplier_code, user_id, business_name, trade_license_number, primary_district_id, depot_address, phone_number, is_verified, division_name, covered_district_ids, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                "Supplier-3001", sup1UserId, "Padma Beverage & Cold Supply Ltd.", "TRD-369688", 1L,
                "Plot 14/B, Road 04, Tejgaon Industrial Area, Dhaka-1208", "+880 1711-894231", true, "Dhaka", "1,2,3", LocalDateTime.now(), LocalDateTime.now()
            );
        }

        try {
            jdbcTemplate.update(
                "INSERT INTO supplier_profiles (id, supplier_code, user_id, business_name, trade_license_number, primary_district_id, depot_address, phone_number, is_verified, division_name, covered_district_ids, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                sup2Id, "Supplier-3002", sup2UserId, "Meghna Coastal Cold Distributors", "TRD-006174", 16L,
                "Plot 22, Kotbari Road, Kandirpar Commercial Zone, Cumilla-3500", "+880 1817-884512", true, "Chittagong", "16,17,18", LocalDateTime.now(), LocalDateTime.now()
            );
        } catch (Exception e) {
            jdbcTemplate.update(
                "INSERT INTO supplier_profiles (supplier_code, user_id, business_name, trade_license_number, primary_district_id, depot_address, phone_number, is_verified, division_name, covered_district_ids, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                "Supplier-3002", sup2UserId, "Meghna Coastal Cold Distributors", "TRD-006174", 16L,
                "Plot 22, Kotbari Road, Kandirpar Commercial Zone, Cumilla-3500", "+880 1817-884512", true, "Chittagong", "16,17,18", LocalDateTime.now(), LocalDateTime.now()
            );
        }

        // Query real generated Supplier IDs
        Long realSup1Id = jdbcTemplate.queryForObject("SELECT id FROM supplier_profiles WHERE supplier_code = 'Supplier-3001'", Long.class);
        Long realSup2Id = jdbcTemplate.queryForObject("SELECT id FROM supplier_profiles WHERE supplier_code = 'Supplier-3002'", Long.class);
        if (realSup1Id == null) realSup1Id = 1L;
        if (realSup2Id == null) realSup2Id = 2L;

        // Seed Sales Officers with SO-2001..SO-2004
        long so1Id = 1L;
        long so2Id = 2L;
        long so3Id = 3L;
        long so4Id = 4L;

        String allSupsDhaka = realSup1Id + "," + realSup2Id;

        // SO 1: Mahbubul Alam
        try {
            jdbcTemplate.update(
                "INSERT INTO sales_officers (id, officer_code, name, email, phone, supplier_id, district_id, city, assigned_area, status, monthly_target, user_id, allocated_supplier_ids, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                so1Id, "SO-2001", "Mahbubul Alam", "alam@fizzdrop.com", "+880 1711-234501", realSup1Id, 1L, "Dhaka", "Dhanmondi", "ACTIVE", new java.math.BigDecimal("2500000.00"), so1UserId, allSupsDhaka, LocalDateTime.now(), LocalDateTime.now()
            );
        } catch (Exception e) {
            jdbcTemplate.update(
                "INSERT INTO sales_officers (officer_code, name, email, phone, supplier_id, district_id, city, assigned_area, status, monthly_target, user_id, allocated_supplier_ids, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                "SO-2001", "Mahbubul Alam", "alam@fizzdrop.com", "+880 1711-234501", realSup1Id, 1L, "Dhaka", "Dhanmondi", "ACTIVE", new java.math.BigDecimal("2500000.00"), so1UserId, allSupsDhaka, LocalDateTime.now(), LocalDateTime.now()
            );
        }

        // SO 2: Tariqul Islam
        try {
            jdbcTemplate.update(
                "INSERT INTO sales_officers (id, officer_code, name, email, phone, supplier_id, district_id, city, assigned_area, status, monthly_target, user_id, allocated_supplier_ids, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                so2Id, "SO-2002", "Tariqul Islam", "tariqul@fizzdrop.com", "+880 1711-234502", realSup1Id, 1L, "Dhaka", "Mohammadpur", "ACTIVE", new java.math.BigDecimal("2000000.00"), so2UserId, String.valueOf(realSup1Id), LocalDateTime.now(), LocalDateTime.now()
            );
        } catch (Exception e) {
            jdbcTemplate.update(
                "INSERT INTO sales_officers (officer_code, name, email, phone, supplier_id, district_id, city, assigned_area, status, monthly_target, user_id, allocated_supplier_ids, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                "SO-2002", "Tariqul Islam", "tariqul@fizzdrop.com", "+880 1711-234502", realSup1Id, 1L, "Dhaka", "Mohammadpur", "ACTIVE", new java.math.BigDecimal("2000000.00"), so2UserId, String.valueOf(realSup1Id), LocalDateTime.now(), LocalDateTime.now()
            );
        }

        // SO 3: Tanvirul Alam Siddiqui
        try {
            jdbcTemplate.update(
                "INSERT INTO sales_officers (id, officer_code, name, email, phone, supplier_id, district_id, city, assigned_area, status, monthly_target, user_id, allocated_supplier_ids, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                so3Id, "SO-2003", "Tanvirul Alam Siddiqui", "tanvir@fizzdrop.com", "+880 1711-234503", realSup2Id, 16L, "Comilla", "Kandirpar", "ACTIVE", new java.math.BigDecimal("1800000.00"), so3UserId, String.valueOf(realSup2Id), LocalDateTime.now(), LocalDateTime.now()
            );
        } catch (Exception e) {
            jdbcTemplate.update(
                "INSERT INTO sales_officers (officer_code, name, email, phone, supplier_id, district_id, city, assigned_area, status, monthly_target, user_id, allocated_supplier_ids, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                "SO-2003", "Tanvirul Alam Siddiqui", "tanvir@fizzdrop.com", "+880 1711-234503", realSup2Id, 16L, "Comilla", "Kandirpar", "ACTIVE", new java.math.BigDecimal("1800000.00"), so3UserId, String.valueOf(realSup2Id), LocalDateTime.now(), LocalDateTime.now()
            );
        }

        // SO 4: Kamrul Hasan Bhuiyan
        try {
            jdbcTemplate.update(
                "INSERT INTO sales_officers (id, officer_code, name, email, phone, supplier_id, district_id, city, assigned_area, status, monthly_target, user_id, allocated_supplier_ids, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                so4Id, "SO-2004", "Kamrul Hasan Bhuiyan", "kamrul@fizzdrop.com", "+880 1711-234504", realSup2Id, 16L, "Comilla", "Kotbari", "ACTIVE", new java.math.BigDecimal("1800000.00"), so4UserId, String.valueOf(realSup2Id), LocalDateTime.now(), LocalDateTime.now()
            );
        } catch (Exception e) {
            jdbcTemplate.update(
                "INSERT INTO sales_officers (officer_code, name, email, phone, supplier_id, district_id, city, assigned_area, status, monthly_target, user_id, allocated_supplier_ids, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                "SO-2004", "Kamrul Hasan Bhuiyan", "kamrul@fizzdrop.com", "+880 1711-234504", realSup2Id, 16L, "Comilla", "Kotbari", "ACTIVE", new java.math.BigDecimal("1800000.00"), so4UserId, String.valueOf(realSup2Id), LocalDateTime.now(), LocalDateTime.now()
            );
        }

        // Query real SO IDs
        Long realSo1Id = jdbcTemplate.queryForObject("SELECT id FROM sales_officers WHERE officer_code = 'SO-2001'", Long.class);
        Long realSo2Id = jdbcTemplate.queryForObject("SELECT id FROM sales_officers WHERE officer_code = 'SO-2002'", Long.class);
        Long realSo3Id = jdbcTemplate.queryForObject("SELECT id FROM sales_officers WHERE officer_code = 'SO-2003'", Long.class);
        Long realSo4Id = jdbcTemplate.queryForObject("SELECT id FROM sales_officers WHERE officer_code = 'SO-2004'", Long.class);
        if (realSo1Id == null) realSo1Id = 1L;
        if (realSo2Id == null) realSo2Id = 2L;
        if (realSo3Id == null) realSo3Id = 3L;
        if (realSo4Id == null) realSo4Id = 4L;

        // Seed Pre-Sales Officers with PSR-4001..PSR-4008
        Object[][] psrData = new Object[][]{
            { "PSR-4001", "Tanvir Hasan", "+880 1911-112201", "tanvir.psr@fizzdrop.com", realSo1Id, "Dhanmondi 15", "Dhanmondi", realSup1Id, "Padma Beverage & Cold Supply Ltd." },
            { "PSR-4002", "Sajib Ahmed", "+880 1911-112202", "sajib.psr@fizzdrop.com", realSo1Id, "Dhanmondi 12", "Dhanmondi", realSup1Id, "Padma Beverage & Cold Supply Ltd." },
            { "PSR-4003", "Nayeem Chowdhury", "+880 1911-112203", "nayeem.psr@fizzdrop.com", realSo1Id, "Dhanmondi 2", "Dhanmondi", realSup1Id, "Padma Beverage & Cold Supply Ltd." },
            { "PSR-4004", "Arifur Rahman", "+880 1911-112204", "rahman.psr@fizzdrop.com", realSo2Id, "Town Hall, Asad Gate", "Mohammadpur", realSup1Id, "Padma Beverage & Cold Supply Ltd." },
            { "PSR-4005", "Zahidul Islam", "+880 1911-112205", "zahid.psr@fizzdrop.com", realSo2Id, "Ring Road, Tajmahal Road", "Mohammadpur", realSup1Id, "Padma Beverage & Cold Supply Ltd." },
            { "PSR-4006", "Faisal Mahmud", "+880 1911-112206", "faisal.psr@fizzdrop.com", realSo2Id, "Bosila", "Mohammadpur", realSup1Id, "Padma Beverage & Cold Supply Ltd." },
            { "PSR-4007", "Mahmudul Hasan", "+880 1814-771201", "mahmudul.psr@fizzdrop.com", realSo3Id, "Kandirpar, New Market", "Kandirpar", realSup2Id, "Meghna Coastal Cold Distributors" },
            { "PSR-4008", "Rakibul Islam", "+880 1814-771202", "rakib.psr@fizzdrop.com", realSo4Id, "Kotbari University", "Kotbari", realSup2Id, "Meghna Coastal Cold Distributors" }
        };

        for (Object[] p : psrData) {
            try {
                jdbcTemplate.update(
                    "INSERT INTO pre_sales_officers (psr_code, name, phone, email, password_hash, sales_officer_id, sub_route, assigned_area, status, supplier_id, supplier_name, created_at, updated_at) " +
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    p[0], p[1], p[2], p[3], "Psr123!", p[4], p[5], p[6], "ACTIVE", p[7], p[8], LocalDateTime.now(), LocalDateTime.now()
                );
            } catch (Exception ignored) {}
        }
    }
}
